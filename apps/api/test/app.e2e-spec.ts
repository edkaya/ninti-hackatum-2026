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
