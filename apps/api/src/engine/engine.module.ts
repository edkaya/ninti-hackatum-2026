import { Module } from '@nestjs/common';
import { CaseEngineModule } from '../case-engine/case-engine.module.js';
import { GateModule } from '../gate/gate.module.js';
import { EngineService } from './engine.service.js';
import { FactRouter } from './matching/fact-router.js';
import { PatientController } from './patient.controller.js';
import { PersonalitiesController } from './personalities.controller.js';
import { PersonalitiesService } from './personalities.service.js';
import { PersonalityRepository } from './personality.repository.js';

@Module({
  imports: [CaseEngineModule, GateModule],
  controllers: [PatientController, PersonalitiesController],
  providers: [EngineService, FactRouter, PersonalitiesService, PersonalityRepository],
  exports: [EngineService],
})
export class EngineModule {}
