import type { CaseHistory } from '@ninti/shared';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CaseHistoryDto implements CaseHistory {
  @IsString() @Matches(/\S/) @MaxLength(2000) presentingComplaint!: string;
  @IsOptional() @IsString() @MaxLength(2000) otherSymptoms?: string;
  @IsOptional() @IsString() @MaxLength(2000) pastMedicalHistory?: string;
  @IsOptional() @IsString() @MaxLength(2000) medications?: string;
  @IsOptional() @IsString() @MaxLength(1000) allergies?: string;
  @IsOptional() @IsString() @MaxLength(2000) socialHistory?: string;
  @IsOptional() @IsString() @MaxLength(2000) familyHistory?: string;
  @IsOptional() @IsString() @MaxLength(2000) doesNotHave?: string;
  @IsOptional() @IsString() @MaxLength(1000) patientView?: string;
}
