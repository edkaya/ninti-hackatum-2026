import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import type { CasePlan, PatientSummary } from '@ninti/shared';
import { CreateCaseDto } from './dto/create-case.dto.js';
import { CaseEngineService } from './case-engine.service.js';

@Controller('cases')
export class CaseEngineController {
  constructor(private readonly cases: CaseEngineService) {}

  @Get()
  list(): PatientSummary[] {
    return this.cases.listSummaries();
  }

  @Post()
  create(@Body() input: CreateCaseDto): Promise<PatientSummary> {
    return this.cases.create(input);
  }

  @Delete(':caseId')
  @HttpCode(204)
  delete(@Param('caseId') caseId: string): Promise<void> {
    return this.cases.delete(caseId);
  }

  /** Teacher view behind "Reveal the case": the planned facts, never the diagnosis. Not used by the interview flow. */
  @Get(':caseId/plan')
  plan(@Param('caseId') caseId: string): CasePlan {
    return this.cases.plan(caseId);
  }

  @Get(':caseId/door-note')
  doorNote(@Param('caseId') caseId: string): PatientSummary {
    return this.cases.summary(caseId);
  }
}
