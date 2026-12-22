import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import type { UserRole } from '../generated/prisma/client.js';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export type AuthRequest = Request & { user?: AuthUser };

export const IS_PUBLIC = 'isPublic';
/** الـ endpoint ده مش محتاج login. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** المستخدم اللي الـ AuthGuard اتأكد منه. */
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthRequest>().user,
);
