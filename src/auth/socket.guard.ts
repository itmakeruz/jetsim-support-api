import { EmitTypes } from '../dto/types';
import { BrowserSessions } from '../security/browser-sessions';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';

@Injectable()
export class MyWebSocketGuard implements CanActivate {
  constructor(private jwt: JwtService, private readonly sessions: BrowserSessions) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient();

    if (!(client?.handshake?.auth?.token || client?.handshake?.headers?.token)) throw new WsException({ status: '401', message: 'Unautharization' });

    try {
      let payload = await this.jwt.verify(client.handshake.auth?.token || client.handshake.headers.token);
      await this.sessions.validate(payload);
      const event = context.switchToWs().getPattern();
      const operatorEvents: string[] = [EmitTypes.SENDMESSAGE, EmitTypes.EXITCHAT];
      if (operatorEvents.includes(event) && !payload.user_id) throw new Error('Operator required');
      if (event === EmitTypes.APPNEWMESSAGE && !payload.uuid) throw new Error('Client required');
      client.user = payload;
      return true;
    } catch (error) {
      console.warn('Upstream request failed');

      throw new WsException({ status: '401', message: 'Unautharization' });
    }
  }
}
