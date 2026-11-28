import type { AvatarName, CreateCaseRequest, PersonalityId } from '@ninti/shared';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CreateCaseSymptomDto } from './create-case-symptom.dto.js';

const avatars = [
  'Angela',
  'Conor',
  'Harold',
  'Jane',
  'Lily',
  'Nicole',
  'Victoria',
] satisfies AvatarName[];

export class CreateCaseDto implements CreateCaseRequest {
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  name!: string;

  @IsInt()
  @Min(0)
  @Max(120)
  age!: number;

  @IsIn(['female', 'male'])
  sex!: 'female' | 'male';

  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  reasonForVisit!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(1000)
  diagnosis!: string;

  @IsIn(avatars)
  avatar!: AvatarName;

  @IsOptional()
  // Built-in or custom-<uuid>; the Patient Engine checks that it exists.
  @IsString()
  @MaxLength(60)
  @Matches(/^[a-z0-9-]+$/)
  personalityId?: PersonalityId;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CreateCaseSymptomDto)
  symptoms!: CreateCaseSymptomDto[];
}
