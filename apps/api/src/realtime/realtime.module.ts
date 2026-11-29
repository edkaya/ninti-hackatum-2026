import { Module } from '@nestjs/common';
import { CaseEngineModule } from '../case-engine/case-engine.module.js';
import { EngineModule } from '../engine/engine.module.js';
import { FeedbackModule } from '../feedback/feedback.module.js';
import { InterviewsModule } from '../interviews/interviews.module.js';
import { OpenAiCallsClient } from './clients/openai-calls.client.js';
import { RealtimeController } from './realtime.controller.js';
import { RealtimeService } from './realtime.service.js';

@Module({
  imports: [CaseEngineModule, EngineModule, FeedbackModule, InterviewsModule],
  controllers: [RealtimeController],
  providers: [RealtimeService, OpenAiCallsClient],
})
export class RealtimeModule {}
