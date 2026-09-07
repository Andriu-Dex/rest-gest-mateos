import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../generated/prisma/enums.js';
import { BranchesService } from './branches.service.js';
import { CreateBranchDto, UpdateBranchDto } from './dto/branches.dto.js';

@ApiTags('branches')
@ApiCookieAuth('rg_access')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('branches')
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Get() @ApiOperation({ summary: 'List branches allowed for the current user' })
  findAll(@CurrentUser() user: AuthenticatedUser) { return this.branches.findAll(user); }

  @Post() @Roles(UserRole.ADMIN) @ApiOperation({ summary: 'Create a branch (ADMIN)' })
  create(@Body() body: CreateBranchDto) { return this.branches.create(body); }

  @Patch(':id') @Roles(UserRole.ADMIN) @ApiOperation({ summary: 'Update a branch (ADMIN)' })
  update(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() body: UpdateBranchDto) {
    return this.branches.update(id, body);
  }
}
