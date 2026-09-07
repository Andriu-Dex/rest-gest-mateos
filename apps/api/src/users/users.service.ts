import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PasswordService } from '../auth/password.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssignBranchesDto, CreateUserDto, ResetPasswordDto, UpdateUserDto } from './dto/users.dto.js';

const userInclude = { branches: { include: { branch: true } } } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly passwords: PasswordService) {}

  async findAll() {
    const users = await this.prisma.user.findMany({ include: userInclude, orderBy: { username: 'asc' } });
    return users.map((user) => this.serialize(user));
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, include: userInclude });
    if (!user) throw new NotFoundException('Usuario no encontrado.');
    return this.serialize(user);
  }

  async create(body: CreateUserDto) {
    const username = body.username.toLowerCase();
    try {
      const user = await this.prisma.user.create({
        data: {
          username,
          firstName: body.firstName.trim(),
          lastName: body.lastName.trim(),
          role: body.role,
          passwordHash: await this.passwords.hash(body.password),
          branches: body.branchIds?.length
            ? { create: body.branchIds.map((branchId) => ({ branch: { connect: { id: branchId } } })) }
            : undefined,
        },
        include: userInclude,
      });
      return this.serialize(user);
    } catch (error) {
      if (this.isUniqueError(error)) throw new ConflictException('El usuario ya existe.');
      throw error;
    }
  }

  async update(id: string, body: UpdateUserDto) {
    await this.requireUser(id);
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        firstName: body.firstName?.trim(),
        lastName: body.lastName?.trim(),
        role: body.role,
        isActive: body.isActive,
        ...(body.isActive === false ? { sessions: { updateMany: { where: { revokedAt: null }, data: { revokedAt: new Date() } } } } : {}),
      },
      include: userInclude,
    });
    return this.serialize(user);
  }

  async assignBranches(id: string, body: AssignBranchesDto) {
    await this.requireUser(id);
    const user = await this.prisma.$transaction(async (transaction) => {
      await transaction.userBranch.deleteMany({ where: { userId: id } });
      if (body.branchIds.length) {
        await transaction.userBranch.createMany({
          data: body.branchIds.map((branchId) => ({ userId: id, branchId })),
        });
      }
      return transaction.user.findUniqueOrThrow({ where: { id }, include: userInclude });
    });
    return this.serialize(user);
  }

  async resetPassword(id: string, body: ResetPasswordDto) {
    await this.requireUser(id);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { passwordHash: await this.passwords.hash(body.password) } }),
      this.prisma.authSession.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    return { message: 'Contraseña restablecida.' };
  }

  private async requireUser(id: string): Promise<void> {
    if (!(await this.prisma.user.findUnique({ where: { id }, select: { id: true } }))) {
      throw new NotFoundException('Usuario no encontrado.');
    }
  }

  private serialize(user: {
    id: string; username: string; firstName: string; lastName: string; role: string; isActive: boolean;
    createdAt: Date; updatedAt: Date; lastLoginAt: Date | null;
    branches: Array<{ branch: { id: string; code: string; name: string; address: string | null; isActive: boolean } }>;
  }) {
    return {
      id: user.id, username: user.username, firstName: user.firstName, lastName: user.lastName,
      role: user.role, isActive: user.isActive, createdAt: user.createdAt, updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt, branches: user.branches.map(({ branch }) => branch),
    };
  }

  private isUniqueError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
