import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtPayload, AuthenticatedUser } from './auth.types.js';
import { PasswordService } from './password.service.js';

const ACCESS_SECONDS = 15 * 60;
const REFRESH_SECONDS = 7 * 24 * 60 * 60;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly passwords: PasswordService,
  ) {}

  async login(username: string, password: string, request: Request, response: Response) {
    const normalizedUsername = username.toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { username: normalizedUsername },
      include: { branches: { include: { branch: true } } },
    });
    if (!user?.isActive || !(await this.passwords.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const session = await this.prisma.authSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: 'pending',
        expiresAt: new Date(Date.now() + REFRESH_SECONDS * 1000),
        userAgent: request.get('user-agent') ?? null,
        ipAddress: request.ip ?? null,
      },
    });
    const tokens = await this.issueTokens(user, session.id);
    await this.prisma.$transaction([
      this.prisma.authSession.update({
        where: { id: session.id },
        data: { refreshTokenHash: await this.passwords.hash(tokens.refreshToken) },
      }),
      this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    ]);
    this.setCookies(response, tokens);
    return this.safeUser(user);
  }

  async refresh(refreshToken: string | undefined, response: Response) {
    if (!refreshToken) throw new UnauthorizedException('Sesión inválida o expirada.');
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
      if (payload.type !== 'refresh') throw new Error('Invalid token type');
      const session = await this.prisma.authSession.findUnique({
        where: { id: payload.sessionId },
        include: { user: { include: { branches: { include: { branch: true } } } } },
      });
      if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= new Date() ||
        !session.user.isActive ||
        !(await this.passwords.verify(session.refreshTokenHash, refreshToken))
      ) {
        throw new Error('Inactive session');
      }
      const tokens = await this.issueTokens(session.user, session.id);
      await this.prisma.authSession.update({
        where: { id: session.id },
        data: { refreshTokenHash: await this.passwords.hash(tokens.refreshToken) },
      });
      this.setCookies(response, tokens);
      return this.safeUser(session.user);
    } catch {
      this.clearCookies(response);
      throw new UnauthorizedException('Sesión inválida o expirada.');
    }
  }

  async logout(user: AuthenticatedUser, response: Response): Promise<{ message: string }> {
    await this.prisma.authSession.updateMany({
      where: { id: user.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    this.clearCookies(response);
    return { message: 'Sesión cerrada correctamente.' };
  }

  async me(user: AuthenticatedUser) {
    const record = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { branches: { include: { branch: true } } },
    });
    return this.safeUser(record);
  }

  async changePassword(user: AuthenticatedUser, currentPassword: string, newPassword: string, response: Response) {
    const record = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await this.passwords.verify(record.passwordHash, currentPassword))) {
      throw new UnauthorizedException('La contraseña actual es incorrecta.');
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await this.passwords.hash(newPassword) },
      }),
      this.prisma.authSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    this.clearCookies(response);
    return { message: 'Contraseña actualizada. Inicie sesión nuevamente.' };
  }

  private async issueTokens(user: { id: string; username: string; role: JwtPayload['role'] }, sessionId: string) {
    const common = { sub: user.id, username: user.username, role: user.role, sessionId, nonce: randomUUID() };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync({ ...common, type: 'access' } satisfies JwtPayload, {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: ACCESS_SECONDS,
      }),
      this.jwt.signAsync({ ...common, type: 'refresh' } satisfies JwtPayload, {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: REFRESH_SECONDS,
      }),
    ]);
    return { accessToken, refreshToken };
  }

  private setCookies(response: Response, tokens: { accessToken: string; refreshToken: string }): void {
    const secure = process.env.NODE_ENV === 'production';
    const base = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' };
    response.cookie('rg_access', tokens.accessToken, { ...base, maxAge: ACCESS_SECONDS * 1000 });
    response.cookie('rg_refresh', tokens.refreshToken, { ...base, maxAge: REFRESH_SECONDS * 1000 });
  }

  private clearCookies(response: Response): void {
    const options = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };
    response.clearCookie('rg_access', options);
    response.clearCookie('rg_refresh', options);
  }

  private safeUser(user: {
    id: string; username: string; firstName: string; lastName: string; role: JwtPayload['role'];
    isActive: boolean; createdAt: Date; updatedAt: Date; lastLoginAt: Date | null;
    branches: Array<{ branch: { id: string; code: string; name: string; address: string | null; isActive: boolean } }>;
  }) {
    return {
      id: user.id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
      branches: user.branches.map(({ branch }) => branch),
    };
  }
}
