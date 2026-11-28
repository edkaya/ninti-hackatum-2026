import { Module } from '@nestjs/common';
import { OpenAiCallsClient } from './clients/openai-calls.client.js';
import { RealtimeController } from './realtime.controller.js';
import { RealtimeService } from './realtime.service.js';

@Module({
  controllers: [RealtimeController],
  providers: [RealtimeService, OpenAiCallsClient],
})
export class RealtimeModule {}
