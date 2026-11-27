import { Server } from 'socket.io';
import { BrowserSessions } from './browser-sessions';
const validators = new WeakMap<Server, { sessions: BrowserSessions; prisma?: any }>();
export function registerSocketSessions(server: Server, sessions: BrowserSessions, prisma?: any) { validators.set(server, {sessions, prisma}); }
/** A broadcast without a room is an operator notification, never a client broadcast. */
export async function secureEmit(server: Server, room: string | null, event: string, payload: unknown) {
  const context = validators.get(server);
  if (!context) return;
  const { sessions, prisma } = context;
  try {
  const sockets = await (room ? server.in(room) : server).fetchSockets();
  await Promise.all(sockets.map(async socket => {
    const principal = socket.data?.principal;
    try {
      if (!principal || principal.exp * 1000 <= Date.now()) throw new Error('Expired session');
      await sessions.validate(principal);
      if (room === null && !principal.user_id) return;
      let safePayload = payload;
      const ticketId = Number((payload as any)?.ticket_id || (event === 'updateticket' ? (payload as any)?.id : 0));
      if (ticketId) {
        const ticket = await prisma?.tickets.findUnique({where:{id:ticketId},select:{operator_id:true,user_id:true}});
        if (!ticket) return;
        if (principal.user_id && principal.role !== 'SUPER_ADMIN' && ticket.operator_id !== principal.user_id) {
          // The shared queue only signals a refresh; it never exposes conversation data.
          if (ticket.operator_id === null && event === 'notification') safePayload = { refresh: true };
          else return;
        }
      } else if (event === 'notification') {
        safePayload = { refresh: true };
      }
      socket.emit(event, safePayload);
    } catch { socket.disconnect(true); }
  }));
  } catch { /* Failed delivery never reopens access or crashes the request. */ }
}
