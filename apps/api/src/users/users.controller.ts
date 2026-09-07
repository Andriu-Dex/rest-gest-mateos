import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AssignBranchesDto, CreateUserDto, ResetPasswordDto, UpdateUserDto } from './dto/users.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiCookieAuth('rg_access')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get() @ApiOperation({ summary: 'List users (ADMIN)' })
  findAll() { return this.users.findAll(); }

  @Get(':id') @ApiOperation({ summary: 'Get a user (ADMIN)' })
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.users.findOne(id); }

  @Post() @ApiOperation({ summary: 'Create a user (ADMIN)' })
  create(@Body() body: CreateUserDto) { return this.users.create(body); }

  @Patch(':id') @ApiOperation({ summary: 'Update a user (ADMIN)' })
  update(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: UpdateUserDto) { return this.users.update(id, body); }

  @Put(':id/branches') @ApiOperation({ summary: 'Replace user branch assignments (ADMIN)' })
  assignBranches(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: AssignBranchesDto) {
    return this.users.assignBranches(id, body);
  }

  @Post(':id/reset-password') @ApiOperation({ summary: 'Reset a user password (ADMIN)' })
  resetPassword(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: ResetPasswordDto) {
    return this.users.resetPassword(id, body);
  }
}
