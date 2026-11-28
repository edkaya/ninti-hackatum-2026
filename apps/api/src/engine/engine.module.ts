import { Module } from '@nestjs/common';
import { GateModule } from '../gate/gate.module.js';
import { EngineService } from './engine.service.js';
import { PatientController } from './patient.controller.js';

@Module({
  imports: [GateModule],
  controllers: [PatientController],
  providers: [EngineService],
  exports: [EngineService],
})
export class EngineModule {}
