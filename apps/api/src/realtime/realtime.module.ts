import { Module } from '@nestjs/common';
import { EngineModule } from '../engine/engine.module.js';
import { FeedbackModule } from '../feedback/feedback.module.js';
import { OpenAiCallsClient } from './clients/openai-calls.client.js';
import { RealtimeController } from './realtime.controller.js';
import { RealtimeService } from './realtime.service.js';

@Module({
  imports: [EngineModule, FeedbackModule],
  controllers: [RealtimeController],
  providers: [RealtimeService, OpenAiCallsClient],
})
export class RealtimeModule {}
