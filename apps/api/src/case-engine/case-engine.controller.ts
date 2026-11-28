import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import type { PatientSummary } from '@ninti/shared';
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
  create(@Body() input: CreateCaseDto): PatientSummary {
    return this.cases.create(input);
  }

  @Delete(':caseId')
  @HttpCode(204)
  delete(@Param('caseId') caseId: string): void {
    this.cases.delete(caseId);
  }

  @Get(':caseId/door-note')
  doorNote(@Param('caseId') caseId: string): PatientSummary {
    return this.cases.summary(caseId);
  }
}
