import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class CreateStaffTaskDto {
  @IsString() @MinLength(1) @MaxLength(200)
  title!: string;

  @IsOptional() @IsString() @MaxLength(2000)
  details?: string;

  @IsOptional() @ValidateIf((_, value) => value !== null) @IsDateString()
  dueOn?: string | null;

  @IsString()
  assignedToId!: string;

  @IsOptional() @IsString()
  clientId?: string;
}

export class UpdateStaffTaskDto extends PartialType(CreateStaffTaskDto) {
  @IsOptional() @IsBoolean()
  done?: boolean;
}

export class StaffTaskQueryDto {
  /** "mine" or everyone's */
  @IsOptional() @IsIn(['mine', 'all'])
  whose: 'mine' | 'all' = 'mine';

  @IsOptional() @IsIn(['open', 'done'])
  state: 'open' | 'done' = 'open';
}
