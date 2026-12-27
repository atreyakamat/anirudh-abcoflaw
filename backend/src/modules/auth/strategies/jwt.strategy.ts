import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../prisma/prisma.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private prisma: PrismaService,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: any) => request?.cookies?.access_token,
        (request: any) => request?.cookies?.session,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        ExtractJwt.fromHeader('authorization'),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('SUPABASE_JWT_SECRET') || configService.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    // Legacy tokens had type='access', Supabase tokens have aud='authenticated'
    if (payload.type && payload.type !== 'access') {
      throw new UnauthorizedException('Invalid token type');
    }

    // A client token must only ever resolve to a client. Clients choose their own email address, so
    // matching it against staff accounts would let anyone sign up as "admin@..." and become an admin.
    if (payload.role === 'CLIENT') {
      return this.validateClient(payload);
    }

    if (!payload.email) {
      throw new UnauthorizedException('Invalid token payload');
    }

    // Tokens issued by this API carry type='access' and the staff user id; Supabase tokens only share the email.
    const user = await this.prisma.user.findFirst({
      where: payload.type === 'access' ? { id: payload.sub } : { email: payload.email },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('User inactive');
    }

    return { id: user.id, email: user.email, role: user.role };
  }

  private async validateClient(payload: any) {
    const client = payload.sub ? await this.prisma.client.findUnique({ where: { id: payload.sub } }) : null;

    if (!client) {
      throw new UnauthorizedException('User not found');
    }
    if (client.deletedAt) {
      throw new UnauthorizedException('Client account inactive');
    }

    return { id: client.id, email: client.email, role: 'CLIENT' };
  }
}
