import { PrismaService } from '../prisma/prisma.service';
import { BrowserSessions } from '../security/browser-sessions';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService, private readonly sessions: BrowserSessions, private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.get('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    await this.sessions.validate(payload);
    if (payload.uuid) return { uuid: payload.uuid, type: 'client' };
    const operator = await this.prisma.operators.findUnique({ where: { id: Number(payload.user_id) } });
    if (!operator || !(operator as any).enabled) throw new UnauthorizedException();
    return { user_id: operator.id, type: 'operator', role: (operator as any).role };
  }
}
