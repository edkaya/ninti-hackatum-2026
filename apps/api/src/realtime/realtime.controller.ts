import { Body, Controller, Delete, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { RealtimeCallAnswer } from '@ninti/shared';
import { RealtimeCallOfferDto } from './dto/realtime-call-offer.dto.js';
import { RealtimeService } from './realtime.service.js';

@Controller('realtime/calls')
export class RealtimeController {
  constructor(private readonly realtime: RealtimeService) {}

  @Post()
  start(@Body() offer: RealtimeCallOfferDto): Promise<RealtimeCallAnswer> {
    return this.realtime.startCall(offer.offerSdp, offer.avatar, offer.caseId);
  }

  @Post(':sessionId/greeting')
  @HttpCode(204)
  greet(@Param('sessionId', ParseUUIDPipe) sessionId: string): void {
    this.realtime.greet(sessionId);
  }

  @Delete(':sessionId')
  @HttpCode(204)
  end(@Param('sessionId', ParseUUIDPipe) sessionId: string): Promise<void> {
    return this.realtime.endCall(sessionId);
  }
}
