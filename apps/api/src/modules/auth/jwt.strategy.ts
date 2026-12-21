import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { getJwtSecret } from './jwt-secret';

export interface JwtPayload {
  sub: string;
  email: string;
  companyId: string | null;
  isSuperAdmin: boolean;
  tokenVersion?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        role: true,
        company: { select: { id: true, status: true } },
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is inactive or missing');
    }
    if (
      payload.tokenVersion !== undefined &&
      payload.tokenVersion !== user.tokenVersion
    ) {
      throw new UnauthorizedException('Session expired due to password update');
    }
    if (user.company && user.company.status === 'SUSPENDED' && !user.isSuperAdmin) {
      throw new UnauthorizedException('Company subscription is suspended');
    }

    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      companyId: user.companyId,
      roleId: user.roleId,
      roleName: user.role?.name ?? null,
      isSuperAdmin: user.isSuperAdmin,
      permissions: user.role?.permissions ?? [],
    };
  }
}
