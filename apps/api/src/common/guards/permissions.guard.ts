import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission } from '@buildtrack/shared';
import {
  PERMISSIONS_KEY,
  SUPER_ADMIN_KEY,
} from '../decorators/permissions.decorator';
import { AuthUser } from '../decorators/current-user.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requireSuperAdmin = this.reflector.getAllAndOverride<boolean>(
      SUPER_ADMIN_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (requireSuperAdmin) {
      if (!user.isSuperAdmin) {
        throw new ForbiddenException('SaaS Super Admin access required');
      }
      return true;
    }

    if (!user.companyId && !user.isSuperAdmin) {
      throw new ForbiddenException('Tenant company context is required');
    }

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    if (user.isSuperAdmin) {
      return true;
    }

    const userPerms = new Set(user.permissions || []);
    const missing = requiredPermissions.filter((p) => !userPerms.has(p));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing required permission(s): ${missing.join(', ')}`,
      );
    }

    return true;
  }
}
