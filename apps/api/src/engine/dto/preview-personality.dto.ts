import { Type } from 'class-transformer';
import { IsDefined, IsIn, ValidateNested } from 'class-validator';
import type { CreatePersonalityRequest, SpeakingStyle } from '@ninti/shared';
import { speakingStyles } from '../personality/compile-personality.js';
import { PersonalityTraitsDto } from './personality-traits.dto.js';

export class PreviewPersonalityDto implements Pick<CreatePersonalityRequest, 'traits' | 'speakingStyle'> {
  @IsDefined() @ValidateNested() @Type(() => PersonalityTraitsDto) traits!: PersonalityTraitsDto;
  @IsIn(Object.keys(speakingStyles)) speakingStyle!: SpeakingStyle;
}
