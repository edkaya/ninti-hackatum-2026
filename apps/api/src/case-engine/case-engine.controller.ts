import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
} from '@nestjs/common';
import { AppConfig } from '../config/app-config.js';
import { CaseEngineService } from './case-engine.service.js';

@Controller('cases')
export class CaseEngineController {
  constructor(
    private readonly cases: CaseEngineService,
    private readonly config: AppConfig,
  ) {}

  @Get()
  listSummaries() {
    return this.cases.listSummaries();
  }

  @Get('debug-status')
  debugStatus() {
    return { enabled: this.config.caseDebugEnabled };
  }

  @Get(':id/debug')
  @Header('Cache-Control', 'no-store')
  debugCase(@Param('id') id: string) {
    if (!this.config.caseDebugEnabled) throw new NotFoundException();
    return this.cases.getCase(id);
  }

  @Get(':id/door-note')
  getDoorNote(@Param('id') id: string) {
    return this.cases.getDoorNote(id);
  }
}
