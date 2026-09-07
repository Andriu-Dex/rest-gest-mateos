import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const branchCodePattern = /^[A-Z0-9_-]+$/;

export class CreateBranchDto {
  @ApiProperty({ example: 'MATRIZ' })
  @IsString() @MinLength(2) @MaxLength(30)
  @Matches(branchCodePattern, { message: 'El código contiene caracteres no permitidos.' })
  code!: string;

  @ApiProperty() @IsString() @MinLength(1) @MaxLength(120)
  name!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(250)
  address?: string;
}

export class UpdateBranchDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(250)
  address?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isActive?: boolean;
}
