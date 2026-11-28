import { Controller, Get, Param } from '@nestjs/common';
import type { PatientSummary } from '@ninti/shared';
import { CaseEngineService } from './case-engine.service.js';

@Controller('cases')
export class CaseEngineController {
  constructor(private readonly cases: CaseEngineService) {}

  @Get()
  list(): PatientSummary[] {
    return this.cases.listSummaries();
  }

  @Get(':caseId/door-note')
  doorNote(@Param('caseId') caseId: string): PatientSummary {
    return this.cases.summary(caseId);
  }
}
