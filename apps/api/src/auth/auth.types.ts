import { UserRole } from '../generated/prisma/enums.js';

export interface AuthenticatedUser {
  id: string;
  username: string;
  role: UserRole;
  sessionId: string;
}

export interface JwtPayload {
  sub: string;
  username: string;
  role: UserRole;
  sessionId: string;
  nonce: string;
  type: 'access' | 'refresh';
}
