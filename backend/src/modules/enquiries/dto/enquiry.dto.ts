import { PartialType, PickType } from '@nestjs/swagger';
import { EnquirySource, EnquiryStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEmail, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

/** Someone who phoned, wrote on WhatsApp or walked in. The website has its own form. */
export class CreateOfficeEnquiryDto {
  @IsString() @MinLength(1) @MaxLength(120)
  name!: string;

  @IsOptional() @IsEmail()
  email?: string;

  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @IsString() @MinLength(1) @MaxLength(4000)
  message!: string;

  @IsEnum(EnquirySource)
  source!: EnquirySource;
}

/** An empty value takes the follow-up day or the person off again. */
export class UpdateEnquiryDto extends PartialType(PickType(CreateOfficeEnquiryDto, ['name', 'email', 'phone'] as const)) {
  @IsOptional() @IsEnum(EnquiryStatus)
  status?: EnquiryStatus;

  @IsOptional() @ValidateIf((_, value) => value !== null) @IsDateString()
  followUpOn?: string | null;

  @IsOptional() @ValidateIf((_, value) => value !== null) @IsString()
  assignedToId?: string | null;
}

export class EnquiryActivityDto {
  @IsString() @MinLength(1) @MaxLength(2000)
  text!: string;
}

export class EnquiryQueryDto {
  @IsOptional() @IsEnum(EnquiryStatus)
  status?: EnquiryStatus;

  @IsOptional() @IsString() @MaxLength(100)
  search?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 30;
}
