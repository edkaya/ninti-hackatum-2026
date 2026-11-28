import { Type } from 'class-transformer';
import { IsDefined, IsIn, IsOptional, IsString, Matches, MaxLength, ValidateNested } from 'class-validator';
import type { CreatePersonalityRequest, SpeakingStyle } from '@ninti/shared';
import { speakingStyles } from '../personality/compile-personality.js';
import { PersonalityTraitsDto } from './personality-traits.dto.js';

export class CreatePersonalityDto implements CreatePersonalityRequest {
  @IsString() @Matches(/\S/) @MaxLength(40) label!: string;
  @IsOptional() @IsString() @MaxLength(160) description?: string;
  @IsDefined() @ValidateNested() @Type(() => PersonalityTraitsDto) traits!: PersonalityTraitsDto;
  @IsIn(Object.keys(speakingStyles)) speakingStyle!: SpeakingStyle;
}
