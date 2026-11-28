import { Body, Controller, Delete, Header, HttpCode, type MessageEvent, Param, ParseUUIDPipe, Post, Sse } from '@nestjs/common';
import type { InterviewFeedback, RealtimeCallAnswer } from '@ninti/shared';
import { map, type Observable } from 'rxjs';
import { FinishInterviewDto } from '../feedback/dto/finish-interview.dto.js';
import { RealtimeCallOfferDto } from './dto/realtime-call-offer.dto.js';
import { RealtimeService } from './realtime.service.js';

@Controller('realtime/calls')
export class RealtimeController {
  constructor(private readonly realtime: RealtimeService) {}

  @Post()
  start(@Body() offer: RealtimeCallOfferDto): Promise<RealtimeCallAnswer> {
    return this.realtime.startCall(offer.offerSdp, { caseId: offer.caseId, personalityId: offer.personalityId, avatar: offer.avatar });
  }

  @Post(':sessionId/greeting')
  @HttpCode(204)
  greet(@Param('sessionId', ParseUUIDPipe) sessionId: string): void {
    this.realtime.greet(sessionId);
  }

  @Sse(':sessionId/events')
  events(@Param('sessionId', ParseUUIDPipe) sessionId: string): Observable<MessageEvent> {
    return this.realtime.callEvents(sessionId).pipe(map((event) => ({ data: event })));
  }

  @Post(':sessionId/finish')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  finish(@Param('sessionId', ParseUUIDPipe) sessionId: string, @Body() input: FinishInterviewDto): Promise<InterviewFeedback> {
    return this.realtime.finishCall(sessionId, input.notes);
  }

  @Delete(':sessionId')
  @HttpCode(204)
  end(@Param('sessionId', ParseUUIDPipe) sessionId: string): Promise<void> {
    return this.realtime.endCall(sessionId);
  }
}
