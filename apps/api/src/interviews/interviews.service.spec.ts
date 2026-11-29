import ExcelJS from 'exceljs';
import type { InterviewRecord } from '@ninti/shared';
import { InterviewsRepository } from './interviews.repository.js';
import { InterviewsService } from './interviews.service.js';

const record = (id: string, caseId: string, finishedAt: string) =>
  ({
    id, caseId, finishedAt, startedAt: finishedAt, coverage: { complaint: 'asked' }, avatar: 'Harold', patient: { doorNote: { name: 'Alex Weber', reasonForVisit: 'Feeling tired' } }, notes: '', personality: { id: 'neutral', label: 'Neutral' },
    feedback: { coverage: { revealed: 3, fullyRevealed: 2, total: 10, weightedPercent: 25 }, diagnosis: { expected: 'x', outcome: 'considered' }, transcript: [{ speaker: 'student', text: 'What brings you in?' }, { speaker: 'patient', text: 'I feel tired.' }] },
  }) as InterviewRecord;

describe('InterviewsService', () => {
  it('lists a case’s interviews newest first, as summaries without the transcript', async () => {
    const interviews = new InterviewsService(new InterviewsRepository());
    await interviews.save(record('a', 'case-1', '2026-11-28T10:00:00.000Z'));
    await interviews.save(record('b', 'case-1', '2026-11-29T10:00:00.000Z'));
    await interviews.save(record('c', 'case-2', '2026-11-29T11:00:00.000Z'));
    const history = await interviews.history('case-1');
    expect(history.map((entry) => entry.id)).toEqual(['b', 'a']);
    expect(history[0]).toEqual({
      id: 'b', caseId: 'case-1', patientName: 'Alex Weber', reasonForVisit: 'Feeling tired', avatar: 'Harold', personalityLabel: 'Neutral', startedAt: '2026-11-29T10:00:00.000Z',
      finishedAt: '2026-11-29T10:00:00.000Z', factsRevealed: 3, factsTotal: 10, weightedPercent: 25, diagnosis: 'considered', coverage: { complaint: 'asked' },
    });
    expect((await interviews.history()).map((entry) => entry.id)).toEqual(['c', 'b', 'a']);
    await expect(interviews.get('missing')).rejects.toThrow('Interview not found.');
  });

  it('exports transcripts as a workbook with one row per line', async () => {
    const interviews = new InterviewsService(new InterviewsRepository());
    await interviews.save(record('a', 'case-1', '2026-11-28T10:00:00.000Z'));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load((await interviews.transcripts('a')).buffer as ArrayBuffer);
    const sheet = workbook.getWorksheet('Transcripts')!;
    expect(sheet.getRow(1).values).toEqual([undefined, 'Date', 'Patient', 'Reason for visit', 'Personality', 'Line', 'Speaker', 'Text']);
    expect(sheet.rowCount).toBe(3);
    expect(sheet.getRow(3).getCell(6).value).toBe('Patient');
    expect(sheet.getRow(3).getCell(7).value).toBe('I feel tired.');
  });
});
