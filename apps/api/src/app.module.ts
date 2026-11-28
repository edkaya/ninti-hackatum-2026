import { Module } from '@nestjs/common';
import { CaseEngineModule } from './case-engine/case-engine.module.js';
import { ConfigModule } from './config/config.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';

@Module({
  imports: [ConfigModule, RealtimeModule, CaseEngineModule],
})
export class AppModule {}
