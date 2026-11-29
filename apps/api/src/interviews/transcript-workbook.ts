import ExcelJS from 'exceljs';
import type { InterviewRecord } from '@ninti/shared';

/** One sheet, one row per spoken line, so the transcripts can be filtered and sorted in Excel. */
export async function transcriptWorkbook(records: InterviewRecord[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Transcripts');
  sheet.columns = [
    { header: 'Date', key: 'date', width: 18, style: { numFmt: 'yyyy-mm-dd hh:mm' } },
    { header: 'Patient', key: 'patient', width: 18 },
    { header: 'Reason for visit', key: 'reason', width: 28 },
    { header: 'Personality', key: 'personality', width: 14 },
    { header: 'Line', key: 'line', width: 6 },
    { header: 'Speaker', key: 'speaker', width: 10 },
    { header: 'Text', key: 'text', width: 90 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  for (const record of records) {
    const { name, reasonForVisit } = record.patient.doorNote;
    record.feedback.transcript.forEach((turn, index) => {
      sheet.addRow({
        date: new Date(record.startedAt),
        patient: name,
        reason: reasonForVisit,
        personality: record.personality.label,
        line: index + 1,
        speaker: turn.speaker === 'student' ? 'Student' : 'Patient',
        text: turn.text,
      });
    });
  }
  sheet.getColumn('text').alignment = { wrapText: true, vertical: 'top' };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
