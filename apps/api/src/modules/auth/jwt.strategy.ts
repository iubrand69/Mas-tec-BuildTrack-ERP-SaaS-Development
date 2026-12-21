import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';

export interface JwtPayload {
  sub: string;
  email: string;
  companyId: string | null;
  isSuperAdmin: boolean;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'buildtrack-dev-jwt-secret-change-in-production',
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
