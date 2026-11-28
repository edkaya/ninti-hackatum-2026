import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { FunctionTool } from '@openai/agents-realtime';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { CaseSheet } from '@ninti/shared';
import { CaseEngineRepository } from '../src/case-engine/case-engine.repository.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { EngineService } from '../src/engine/engine.service.js';
import { PersonalityRepository, type StoredPersonality } from '../src/engine/personality.repository.js';

describe('Realtime calls API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.OPENAI_API_KEY ??= 'test-key';
    // Never call OpenAI from tests: word-overlap matching, no background planning.
    process.env.GATE_MATCHING = 'words';
    process.env.PLAN_CREATED_CASES = 'false';
    const localCases = new Map<string, CaseSheet>();
    const deleted = new Set<string>();
    const personalities = new Map<string, StoredPersonality>();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CaseEngineRepository)
      .useValue({
        list: () => [...localCases.values()],
        get: (id: string) => localCases.get(id),
        save: (sheet: CaseSheet) => localCases.set(sheet.id, sheet),
        isDeleted: (id: string) => deleted.has(id),
        markDeleted: (id: string) => deleted.add(id),
      })
      .overrideProvider(PersonalityRepository)
      .useValue({
        list: () => [...personalities.values()],
        get: (id: string) => personalities.get(id),
        save: (personality: StoredPersonality) => personalities.set(personality.id, personality),
        delete: (id: string) => personalities.delete(id),
      })
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('describes the current patient without case facts', async () => {
    const response = await request(app.getHttpServer()).get('/api/patient').expect(200);
    expect(response.body).toMatchObject({ defaults: { avatar: 'Harold' }, doorNote: { reasonForVisit: 'Feeling tired' } });
    expect(JSON.stringify(response.body)).not.toMatch(/facts|pack a day|blood pressure/);
  });

  it('serves ten safe case summaries and rejects unknown cases', async () => {
    const http = request(app.getHttpServer());
    await http.get('/api/cases').expect(200).expect(({ body }) => {
      expect(body).toHaveLength(10);
      expect(body[0]).toMatchObject({ caseId: 'agentclinic-medqa-extended-001', defaults: { avatar: 'Nicole' } });
      expect(body[0]).not.toHaveProperty('facts');
      expect(body[0]).not.toHaveProperty('meta');
    });
    await http.get('/api/cases/agentclinic-medqa-extended-010/door-note').expect(200);
    await http.get('/api/cases/missing/door-note').expect(404);
    const offerSdp = ['v=0', 's=-', 'm=audio 9 UDP/TLS/RTP/SAVPF 111'].join('\r\n');
    await http.post('/api/realtime/calls').send({ offerSdp, caseId: 'missing' }).expect(404);
  });

  it('reveals a case plan for the door note, without the diagnosis', async () => {
    const http = request(app.getHttpServer());
    const { body } = await http.get('/api/cases/agentclinic-medqa-extended-001/plan').expect(200);
    expect(body.facts.length).toBeGreaterThan(5);
    expect(Object.keys(body.facts[0]).sort()).toEqual(['category', 'id', 'key', 'needsTrust', 'normal', 'present', 'stages', 'topic']);
    expect(JSON.stringify(body)).not.toMatch(/myasthenia/i);
    await http.get('/api/cases/missing/plan').expect(404);
  });

  it('validates and creates a practice case that can be found again', async () => {
    const http = request(app.getHttpServer());
    const input = {
      name: 'Example Patient', age: 59, sex: 'female', reasonForVisit: 'Cough',
      diagnosis: 'Private diagnosis', avatar: 'Angela',
      history: { presentingComplaint: 'It’s worse at night.' },
    };
    await http.post('/api/cases').send({ ...input, history: { presentingComplaint: ' ' } }).expect(400);
    await http.post('/api/cases').send({ ...input, avatar: 'Unknown' }).expect(400);
    const created = await http.post('/api/cases').send(input).expect(201);
    expect(created.body).toMatchObject({ doorNote: { name: input.name }, defaults: { avatar: 'Angela' } });
    expect(JSON.stringify(created.body)).not.toContain('Private diagnosis');
    await http.get(`/api/cases/${created.body.caseId}/door-note`).expect(200, created.body);
    const engine = app.get(EngineService);
    const sessionId = 'created-case-test';
    const patient = engine.start(sessionId, { caseId: created.body.caseId });
    expect(patient.instructions).not.toContain('Private diagnosis');
    const recall = patient.tools.find((tool) => tool.name === 'recall') as unknown as FunctionTool;
    const question = 'What makes it better or worse?';
    engine.studentSaid(sessionId, question);
    const response = await recall.invoke(undefined as never, JSON.stringify({ question }));
    expect(JSON.parse(response as string).you_can_say).toEqual([input.history.presentingComplaint]);
    engine.end(sessionId);
    await http.get('/api/cases').expect(200).expect(({ body }) => {
      expect(body).toHaveLength(11);
      expect(body).toContainEqual(created.body);
    });
  });

  it('removes catalog cases and prevents new consultations for them', async () => {
    const http = request(app.getHttpServer());
    const id = 'agentclinic-medqa-extended-001';
    await http.delete(`/api/cases/${id}`).expect(204);
    await http.delete(`/api/cases/${id}`).expect(204);
    await http.delete('/api/cases/missing').expect(404);
    await http.get('/api/cases').expect(200).expect(({ body }) => {
      expect(body).toHaveLength(9);
      expect(body).not.toContainEqual(expect.objectContaining({ caseId: id }));
    });
    await http.get(`/api/cases/${id}/door-note`).expect(404);
    const offerSdp = ['v=0', 's=-', 'm=audio 9 UDP/TLS/RTP/SAVPF 111'].join('\r\n');
    await http.post('/api/realtime/calls').send({ offerSdp, caseId: id }).expect(404);
  });

  it('lists the personalities without behaviour internals', async () => {
    const response = await request(app.getHttpServer()).get('/api/personalities').expect(200);
    expect(response.body).toHaveLength(7);
    expect(Object.keys(response.body[0]).sort()).toEqual(['builtIn', 'description', 'id', 'label', 'speakingStyle', 'traits']);
  });

  it('creates, previews, uses and deletes a custom personality', async () => {
    const http = request(app.getHttpServer());
    const traits = { anxiety: 3, talkativeness: 4, openness: 2, trustAtStart: 1, healthLiteracy: 0, humour: 2 };
    await http.post('/api/personalities').send({ label: ' ', traits, speakingStyle: 'warm' }).expect(400);
    await http.post('/api/personalities').send({ label: 'Mia', traits: { ...traits, humour: 7 }, speakingStyle: 'warm' }).expect(400);
    await http.post('/api/personalities').send({ label: 'Mia', traits, speakingStyle: 'shouty' }).expect(400);
    const preview = await http.post('/api/personalities/preview').send({ traits, speakingStyle: 'warm' }).expect(200);
    expect(preview.body.lines.join(' ')).toContain('warm and unhurried');

    const created = await http.post('/api/personalities').send({ label: 'Mia', description: 'Talks a lot', traits, speakingStyle: 'warm' }).expect(201);
    expect(created.body).toMatchObject({ label: 'Mia', builtIn: false, traits });
    expect(created.body.id).toMatch(/^custom-/);
    await http.get('/api/personalities').expect(200).expect(({ body }) => expect(body).toHaveLength(8));
    expect(app.get(EngineService).start('custom-e2e', { personalityId: created.body.id }).instructions).toContain('warm and unhurried');
    app.get(EngineService).end('custom-e2e');

    await http.delete('/api/personalities/neutral').expect(400);
    await http.delete(`/api/personalities/${created.body.id}`).expect(204);
    await http.delete(`/api/personalities/${created.body.id}`).expect(404);
  });

  it('rejects an encounter that does not fit the case before contacting OpenAI', async () => {
    const http = request(app.getHttpServer());
    const offerSdp = ['v=0', 's=-', 'm=audio 9 UDP/TLS/RTP/SAVPF 111'].join('\r\n');
    await http.post('/api/realtime/calls').send({ offerSdp, caseId: 'avelios-fatigue', avatar: 'Jane' }).expect(400);
    await http.post('/api/realtime/calls').send({ offerSdp, caseId: 'avelios-fatigue', personalityId: 'brave' }).expect(400);
    await http.post('/api/realtime/calls').send({ offerSdp, caseId: 'avelios-fatigue', personalityId: 'Not Valid!' }).expect(400);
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

  it('returns 404 for the mood stream of an unknown session', () => {
    return request(app.getHttpServer()).get(`/api/realtime/calls/${randomUUID()}/events`).expect(404);
  });

  it('treats ending an unknown session as done', () => {
    return request(app.getHttpServer()).delete(`/api/realtime/calls/${randomUUID()}`).expect(204);
  });
});
