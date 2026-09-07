import { ForbiddenException, Injectable } from '@nestjs/common';
import { UserRole } from '../generated/prisma/enums.js';
import { AuthenticatedUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class BranchAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async canAccess(user: Pick<AuthenticatedUser, 'id' | 'role'>, branchId: string): Promise<boolean> {
    if (user.role === UserRole.ADMIN) return true;
    return (await this.prisma.userBranch.count({
      where: { userId: user.id, branchId, branch: { isActive: true }, user: { isActive: true } },
    })) > 0;
  }

  async assertAccess(user: Pick<AuthenticatedUser, 'id' | 'role'>, branchId: string): Promise<void> {
    if (!(await this.canAccess(user, branchId))) {
      throw new ForbiddenException('No tiene acceso a esta sucursal.');
    }
  }
}
