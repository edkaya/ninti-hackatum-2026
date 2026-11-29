import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import type { PersonalityPreview, PersonalitySummary } from '@ninti/shared';
import { CreatePersonalityDto } from './dto/create-personality.dto.js';
import { PreviewPersonalityDto } from './dto/preview-personality.dto.js';
import { PersonalitiesService } from './personalities.service.js';

@Controller('personalities')
export class PersonalitiesController {
  constructor(private readonly personalities: PersonalitiesService) {}

  @Get()
  list(): PersonalitySummary[] {
    return this.personalities.list();
  }

  @Post()
  create(@Body() request: CreatePersonalityDto): Promise<PersonalitySummary> {
    return this.personalities.create(request);
  }

  @Post('preview')
  @HttpCode(200)
  preview(@Body() request: PreviewPersonalityDto): PersonalityPreview {
    return this.personalities.preview(request);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string): Promise<void> {
    return this.personalities.delete(id);
  }
}
