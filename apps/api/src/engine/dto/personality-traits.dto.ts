import { IsInt, Max, Min } from 'class-validator';
import type { PersonalityTraits } from '@ninti/shared';

export class PersonalityTraitsDto implements PersonalityTraits {
  @IsInt() @Min(0) @Max(4) anxiety!: number;
  @IsInt() @Min(0) @Max(4) talkativeness!: number;
  @IsInt() @Min(0) @Max(4) openness!: number;
  @IsInt() @Min(0) @Max(4) trustAtStart!: number;
  @IsInt() @Min(0) @Max(4) healthLiteracy!: number;
  @IsInt() @Min(0) @Max(4) humour!: number;
}
