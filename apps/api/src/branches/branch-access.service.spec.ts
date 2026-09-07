import { describe, expect, it, vi } from 'vitest';
import { UserRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BranchAccessService } from './branch-access.service.js';

describe('BranchAccessService', () => {
  it('allows ADMIN without requiring an assignment', async () => {
    const prisma = { userBranch: { count: vi.fn() } } as unknown as PrismaService;
    await expect(new BranchAccessService(prisma).canAccess({ id: 'admin', role: UserRole.ADMIN }, 'branch')).resolves.toBe(true);
    expect(prisma.userBranch.count).not.toHaveBeenCalled();
  });

  it('allows STAFF only when an active assignment exists', async () => {
    const count = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    const service = new BranchAccessService({ userBranch: { count } } as unknown as PrismaService);
    await expect(service.canAccess({ id: 'staff', role: UserRole.STAFF }, 'assigned')).resolves.toBe(true);
    await expect(service.canAccess({ id: 'staff', role: UserRole.STAFF }, 'other')).resolves.toBe(false);
  });
});
