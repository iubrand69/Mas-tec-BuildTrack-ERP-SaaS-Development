import { SetMetadata } from '@nestjs/common';
import { Permission } from '@buildtrack/shared';

export const PERMISSIONS_KEY = 'required_permissions';
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const SUPER_ADMIN_KEY = 'require_super_admin';
export const RequireSuperAdmin = () => SetMetadata(SUPER_ADMIN_KEY, true);
