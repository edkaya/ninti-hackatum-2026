import type { CreateCaseSymptom } from '@ninti/shared';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateCaseSymptomDto implements CreateCaseSymptom {
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  answer!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  @MaxLength(200, { each: true })
  triggers!: string[];
}
