import { Module } from '@nestjs/common';
import { CaseEngineController } from './case-engine.controller.js';
import { CaseEngineRepository } from './case-engine.repository.js';
import { CaseEngineService } from './case-engine.service.js';
import { InterviewPlanner } from './planning/interview-planner.js';

@Module({
  controllers: [CaseEngineController],
  providers: [CaseEngineService, CaseEngineRepository, InterviewPlanner],
  exports: [CaseEngineService],
})
export class CaseEngineModule {}
