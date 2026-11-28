import { Module } from '@nestjs/common';
import { CaseEngineController } from './case-engine.controller.js';
import { CaseEngineService } from './case-engine.service.js';

@Module({
  controllers: [CaseEngineController],
  providers: [CaseEngineService],
  exports: [CaseEngineService],
})
export class CaseEngineModule {}
