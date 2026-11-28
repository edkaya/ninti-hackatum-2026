import { IsString, MaxLength } from 'class-validator';

export class FinishInterviewDto {
  @IsString()
  @MaxLength(20000)
  notes!: string;
}
