import { IsISO8601, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class AttendanceMonthDto {
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Write the month like 2027-01' })
  month!: string;
}

export class CorrectAttendanceDto {
  @IsOptional() @IsISO8601({ strict: true })
  inAt?: string;

  @IsOptional() @ValidateIf((_, value) => value !== null) @IsISO8601({ strict: true })
  outAt?: string | null;

  @IsString() @MinLength(3) @MaxLength(300)
  reason!: string;
}
