import { Controller, Get } from '@nestjs/common';
import type { PatientSummary } from '@ninti/shared';
import { EngineService } from './engine.service.js';

@Controller('patient')
export class PatientController {
  constructor(private readonly engine: EngineService) {}

  @Get()
  current(): PatientSummary {
    return this.engine.currentPatient();
  }
}
