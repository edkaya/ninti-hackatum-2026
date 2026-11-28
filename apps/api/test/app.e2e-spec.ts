import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

describe('Realtime calls API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.OPENAI_API_KEY ??= 'test-key';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('describes the current patient without case facts', async () => {
    const response = await request(app.getHttpServer()).get('/api/patient').expect(200);
    expect(response.body).toMatchObject({ avatar: 'Harold', doorNote: { reasonForVisit: 'Feeling tired' } });
    expect(JSON.stringify(response.body)).not.toMatch(/facts|pack a day|blood pressure/);
  });

  it('serves ten safe case summaries and rejects unknown cases', async () => {
    const http = request(app.getHttpServer());
    await http.get('/api/cases').expect(200).expect(({ body }) => {
      expect(body).toHaveLength(10);
      expect(body[0]).toMatchObject({ caseId: 'agentclinic-medqa-extended-001', avatar: 'Nicole' });
      expect(body[0]).not.toHaveProperty('facts');
      expect(body[0]).not.toHaveProperty('meta');
    });
    await http.get('/api/cases/agentclinic-medqa-extended-010/door-note').expect(200);
    await http.get('/api/cases/missing/door-note').expect(404);
    const offerSdp = ['v=0', 's=-', 'm=audio 9 UDP/TLS/RTP/SAVPF 111'].join('\r\n');
    await http.post('/api/realtime/calls').send({ offerSdp, caseId: 'missing' }).expect(404);
  });

  it('rejects a call without an SDP offer', () => {
    return request(app.getHttpServer()).post('/api/realtime/calls').send({}).expect(400);
  });

  it('rejects an offer that is not audio-only SDP before contacting OpenAI', () => {
    return request(app.getHttpServer()).post('/api/realtime/calls').send({ offerSdp: 'not sdp' }).expect(400);
  });

  it('returns 404 when greeting an unknown session', () => {
    return request(app.getHttpServer()).post(`/api/realtime/calls/${randomUUID()}/greeting`).expect(404);
  });

  it('treats ending an unknown session as done', () => {
    return request(app.getHttpServer()).delete(`/api/realtime/calls/${randomUUID()}`).expect(204);
  });
});
