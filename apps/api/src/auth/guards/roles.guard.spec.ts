import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { UserRole } from '../../generated/prisma/enums.js';
import { RolesGuard } from './roles.guard.js';

function context(role: UserRole): ExecutionContext {
  return {
    getHandler: vi.fn(), getClass: vi.fn(),
    switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows ADMIN when ADMIN is required', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue([UserRole.ADMIN]) } as unknown as Reflector;
    expect(new RolesGuard(reflector).canActivate(context(UserRole.ADMIN))).toBe(true);
  });

  it('denies STAFF when ADMIN is required', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue([UserRole.ADMIN]) } as unknown as Reflector;
    expect(new RolesGuard(reflector).canActivate(context(UserRole.STAFF))).toBe(false);
  });
});
