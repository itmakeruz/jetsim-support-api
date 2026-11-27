import { secureEmit, registerSocketSessions } from './security/socket-delivery';
import { BrowserSessions } from './security/browser-sessions';
import {
  SubscribeMessage,
  ConnectedSocket,
  WebSocketGateway,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketServer,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, UseGuards } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { OperatorMessageHendler } from './message-hendler/operator-message-handler';
import { MyWebSocketGuard } from './auth/socket.guard';
import { ClientMessageHendler } from './message-hendler/client-message-handler';
import { deleteMessageDto, editMessageDto, exitChatDto, sendMessageDto } from './message-hendler/dto/sendMessageDto';
import { ZodValidationPipe } from './message-hendler/socket-validator-pipe/validator-service';
import { DeleteMessageData, EditMessageData, ExitChatData, SendMessageData } from './message-hendler/socket-validator-pipe/schema';
import { EmitTypes } from './dto/types';
import { EditMessage } from './message-hendler/editmessage-handler';
import { DeleteMessage } from './message-hendler/delete-message-hendler';
import { ExitChat } from './message-hendler/exit-chat';

@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGINS || 'https://support.jetsim.ru').split(','),
  },
})
@Injectable()
@UseGuards(MyWebSocketGuard)
export class SocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  constructor(
    private prisma: PrismaService,
    private readonly sessions: BrowserSessions,
    private jwt: JwtService,
    private operatorService: OperatorMessageHendler,
    private clientService: ClientMessageHendler,
    private editmessage: EditMessage,
    private deletemessage: DeleteMessage,
    private readonly exitchat: ExitChat,
  ) {}

  @WebSocketServer() server: Server;

  afterInit(server: Server) { registerSocketSessions(server, this.sessions, this.prisma); }

  async handleConnection(data: Socket) {
    try {
      let client = await this.jwtVerify(data);

      if (client?.user?.user_id) {
        await client.join(`operator:${client.user.user_id}`);
        await this.prisma.operators.update({
          where: {
            id: client.user.user_id,
          },
          data: {
            is_active: true,
            socket_id: client.id,
          },
        });
      } else if (client?.user?.uuid) {
        const user = await this.prisma.users.update({
          where: {
            chat_id: client.user.uuid,
          },
          data: { is_online: true, socket_id: client.id },
        });
        await client.join(`user:${user.id}`);
      }
    } catch (error) { data.disconnect(); }
  }

  async handleDisconnect(data: Socket) {
    try {
      // The authenticated identity is retained server-side; expiry must not leave an operator online forever.
      const client: any = data;
      client.user = data.data?.principal;
      if (client?.user?.user_id) {
        const sockets = await this.server.in(`operator:${client.user.user_id}`).fetchSockets();
        const hasAnotherConnection = sockets.some((socket) => socket.id !== data.id);
        if (hasAnotherConnection) return;
        await this.prisma.operators.update({
          where: { id: client.user.user_id },
          data: { is_active: false },
        });
      } else if (client?.user?.uuid) {
        const user = await this.prisma.users.findUnique({ where: { chat_id: client.user.uuid }, select: { id: true } });
        if (!user) return;
        const sockets = await this.server.in(`user:${user.id}`).fetchSockets();
        const hasAnotherConnection = sockets.some((socket) => socket.id !== data.id);
        if (hasAnotherConnection) return;
        await this.prisma.users.update({
          where: { chat_id: client.user.uuid },
          data: { is_online: false },
        });
      }
    } catch (error) {

    }
  }

  @SubscribeMessage(EmitTypes.SENDMESSAGE)
  async sendMessage(@MessageBody(new ZodValidationPipe(SendMessageData)) body: sendMessageDto, @ConnectedSocket() client: Socket) {
    return await this.operatorService.sendMessage(body, client, this.server);
  }

  @SubscribeMessage(EmitTypes.APPNEWMESSAGE)
  async appSendMessage(@MessageBody(new ZodValidationPipe(SendMessageData)) body: sendMessageDto, @ConnectedSocket() client: Socket) {
    return await this.clientService.sendMessage(body, client, this.server);
  }

  @SubscribeMessage(EmitTypes.EDITMESSAGE)
  async editMessage(@MessageBody(new ZodValidationPipe(EditMessageData)) body: editMessageDto, @ConnectedSocket() client: Socket) {
    return await this.editmessage.editMessage(body, client, this.server);
  }

  @SubscribeMessage(EmitTypes.DELETEMESSAGE)
  async deleteMessage(@MessageBody(new ZodValidationPipe(DeleteMessageData)) body: deleteMessageDto, @ConnectedSocket() client: Socket) {
    return await this.deletemessage.deleteMessage(body, client, this.server);
  }

  @SubscribeMessage(EmitTypes.EXITCHAT)
  async exitChat(@MessageBody(new ZodValidationPipe(ExitChatData)) body: exitChatDto, @ConnectedSocket() client: Socket) {
    return await this.exitchat.exitChat(body, client, this.server);
  }

  private async jwtVerify(client) {
    try {
      const token = client.handshake.auth?.token || client.handshake.headers.token;
      client.user = await this.jwt.verify(token);
      await this.sessions.validate(client.user);
      client.data.principal = client.user;
      return client;
    } catch (error) {
      client.disconnect(true);
      secureEmit(this.server, client.id, 'exception', { status: 401, message: 'Unauthorized' });
      return false;
    }
  }
}
