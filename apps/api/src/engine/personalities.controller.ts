import { Controller, Get } from '@nestjs/common';
import type { PersonalitySummary } from '@ninti/shared';
import { personalitySummaries } from './personality/personalities.js';

@Controller('personalities')
export class PersonalitiesController {
  @Get()
  list(): PersonalitySummary[] {
    return personalitySummaries();
  }
}
