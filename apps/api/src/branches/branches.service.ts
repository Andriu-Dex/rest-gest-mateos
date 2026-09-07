import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '../generated/prisma/enums.js';
import { AuthenticatedUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBranchDto, UpdateBranchDto } from './dto/branches.dto.js';

@Injectable()
export class BranchesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(user: AuthenticatedUser) {
    return this.prisma.branch.findMany({
      where: user.role === UserRole.ADMIN ? undefined : { isActive: true, users: { some: { userId: user.id } } },
      orderBy: { code: 'asc' },
    });
  }

  async create(body: CreateBranchDto) {
    try {
      return await this.prisma.branch.create({
        data: { code: body.code.toUpperCase(), name: body.name.trim(), address: body.address?.trim() || null },
      });
    } catch (error) {
      if (this.isUniqueError(error)) throw new ConflictException('El código de sucursal ya existe.');
      throw error;
    }
  }

  async update(id: string, body: UpdateBranchDto) {
    if (!(await this.prisma.branch.findUnique({ where: { id }, select: { id: true } }))) {
      throw new NotFoundException('Sucursal no encontrada.');
    }
    return this.prisma.branch.update({
      where: { id },
      data: {
        name: body.name?.trim(),
        address: body.address === undefined ? undefined : body.address?.trim() || null,
        isActive: body.isActive,
      },
    });
  }

  private isUniqueError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
