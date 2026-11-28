import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';

@Module({
  imports: [ConfigModule, RealtimeModule],
})
export class AppModule {}
