import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthenticatedUser, JwtPayload } from '../auth.types.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const token = request.cookies?.rg_access as string | undefined;
    if (!token) throw new UnauthorizedException('Sesión requerida.');

    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_ACCESS_SECRET,
      });
      if (payload.type !== 'access') throw new Error('Invalid token type');
      const session = await this.prisma.authSession.findUnique({
        where: { id: payload.sessionId },
        include: { user: true },
      });
      if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.user.isActive) {
        throw new Error('Inactive session');
      }
      request.user = {
        id: session.user.id,
        username: session.user.username,
        role: session.user.role,
        sessionId: session.id,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Sesión inválida o expirada.');
    }
  }
}
