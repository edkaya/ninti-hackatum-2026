import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { BadRequestException, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { AppConfig } from '../src/config/app-config.js';
import { configureApp } from '../src/configure-app.js';
import { OpenAiCallsClient } from '../src/realtime/clients/openai-calls.client.js';

describe('Realtime calls API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.OPENAI_API_KEY ??= 'test-key';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects a call without an SDP offer', () => {
    return request(app.getHttpServer())
      .post('/api/realtime/calls')
      .send({})
      .expect(400);
  });

  it('rejects an offer that is not audio-only SDP before contacting OpenAI', () => {
    return request(app.getHttpServer())
      .post('/api/realtime/calls')
      .send({ offerSdp: 'not sdp' })
      .expect(400);
  });

  it('returns 404 when greeting an unknown session', () => {
    return request(app.getHttpServer())
      .post(`/api/realtime/calls/${randomUUID()}/greeting`)
      .expect(404);
  });

  it('treats ending an unknown session as done', () => {
    return request(app.getHttpServer())
      .delete(`/api/realtime/calls/${randomUUID()}`)
      .expect(204);
  });
});

describe('Case Engine API (e2e)', () => {
  it('serves only draft previews and handles missing cases', async () => {
    process.env.OPENAI_API_KEY ??= 'test-key';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AppConfig)
      .useValue({ caseDebugEnabled: false, openaiApiKey: 'test-key' })
      .compile();
    const app = configureApp(moduleRef.createNestApplication());
    try {
      await app.init();
      const server = request(app.getHttpServer());
      await server
        .get('/api/cases')
        .expect(200)
        .expect(({ body }) => {
          expect(body).toHaveLength(10);
          expect(body[0]).toEqual({
            id: 'agentclinic-medqa-extended-001',
            version: 1,
            status: 'draft',
            title: 'Double vision',
            avatar: 'Nicole',
          });
        });
      await server
        .get('/api/cases/agentclinic-medqa-extended-003/door-note')
        .expect(200, {
          id: 'agentclinic-medqa-extended-003',
          version: 1,
          status: 'draft',
          age: { value: 8, unit: 'months' },
          sex: 'male',
          reasonForVisit: 'Feeding difficulties',
          speaker: 'caregiver',
          avatar: 'Jane',
        });
      await server.get('/api/cases/agentclinic-medqa-extended-001').expect(404);
      await server.get('/api/cases/missing/door-note').expect(404);
      const offerSdp = ['v=0', 's=-', 'm=audio 9 UDP/TLS/RTP/SAVPF 111'].join(
        '\r\n',
      );
      const createCall = vi
        .spyOn(app.get(OpenAiCallsClient), 'create')
        .mockRejectedValue(
          new BadRequestException('Stop before attaching the sideband.'),
        );
      await server
        .post('/api/realtime/calls')
        .send({ offerSdp, caseId: 'missing' })
        .expect(404);
      expect(createCall).not.toHaveBeenCalled();
      await server
        .post('/api/realtime/calls')
        .send({
          offerSdp,
          caseId: 'agentclinic-medqa-extended-001',
          avatar: 'Harold',
        })
        .expect(400);
      expect(createCall).toHaveBeenCalledExactlyOnceWith(offerSdp, 'marin');
      await server
        .get('/api/cases/debug-status')
        .expect(200, { enabled: false });
      await server
        .get('/api/cases/agentclinic-medqa-extended-001/debug')
        .expect(404);
      Object.assign(app.get(AppConfig), { caseDebugEnabled: true });
      await server
        .get('/api/cases/debug-status')
        .expect(200, { enabled: true });
      await server
        .get('/api/cases/agentclinic-medqa-extended-001/debug')
        .expect('Cache-Control', 'no-store')
        .expect(200)
        .expect(({ body }) => {
          expect(body.meta.diagnosis).toBe('Myasthenia gravis');
          expect(body.sourceEvidence.testResults).toBeDefined();
        });
    } finally {
      await app.close();
    }
  });
});
