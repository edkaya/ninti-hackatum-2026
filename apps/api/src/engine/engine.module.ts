import { Module } from '@nestjs/common';
import { GateModule } from '../gate/gate.module.js';
import { EngineService } from './engine.service.js';

@Module({
  imports: [GateModule],
  providers: [EngineService],
  exports: [EngineService],
})
export class EngineModule {}
