import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsBoolean, IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { UserRole } from '../../generated/prisma/enums.js';

const usernamePattern = /^[A-Za-z0-9._-]+$/;

export class CreateUserDto {
  @ApiProperty({ example: 'mesero.1' })
  @IsString() @MinLength(3) @MaxLength(50)
  @Matches(usernamePattern, { message: 'El usuario contiene caracteres no permitidos.' })
  username!: string;

  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80)
  firstName!: string;

  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80)
  lastName!: string;

  @ApiProperty({ enum: UserRole }) @IsEnum(UserRole)
  role!: UserRole;

  @ApiProperty({ minLength: 10, maxLength: 128 }) @IsString() @MinLength(10) @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional() @IsArray() @ArrayUnique() @IsUUID('4', { each: true })
  branchIds?: string[];
}

export class UpdateUserDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(80)
  firstName?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(80)
  lastName?: string;

  @ApiPropertyOptional({ enum: UserRole }) @IsOptional() @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class AssignBranchesDto {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray() @ArrayUnique() @IsUUID('4', { each: true })
  branchIds!: string[];
}

export class ResetPasswordDto {
  @ApiProperty({ minLength: 10, maxLength: 128 })
  @IsString() @MinLength(10) @MaxLength(128)
  password!: string;
}
