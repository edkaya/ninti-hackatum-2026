import { Controller, Get, Header, Param, ParseUUIDPipe, Query, StreamableFile } from '@nestjs/common';
import type { InterviewRecord, InterviewRecordSummary } from '@ninti/shared';
import { InterviewsService } from './interviews.service.js';

const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviews: InterviewsService) {}

  @Get()
  history(@Query('caseId') caseId?: string): Promise<InterviewRecordSummary[]> {
    return this.interviews.history(caseId);
  }

  // Declared before ':id', which would otherwise reject this path as a malformed id.
  @Get('transcripts.xlsx')
  @Header('Content-Type', xlsx)
  @Header('Content-Disposition', 'attachment; filename="ninti-transcripts.xlsx"')
  async allTranscripts(): Promise<StreamableFile> {
    return new StreamableFile(await this.interviews.transcripts());
  }

  @Get(':id/transcript.xlsx')
  @Header('Content-Type', xlsx)
  @Header('Content-Disposition', 'attachment; filename="ninti-transcript.xlsx"')
  async transcript(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    return new StreamableFile(await this.interviews.transcripts(id));
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<InterviewRecord> {
    return this.interviews.get(id);
  }
}
