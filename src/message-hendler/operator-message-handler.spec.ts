import { registerSocketSessions } from '../security/socket-delivery';
import { OperatorMessageHendler } from './operator-message-handler';

describe('OperatorMessageHendler', () => {
  it.each(['OPERATOR', 'SUPER_ADMIN'])('routes a %s reply to the ticket owner and preserves another assignee', async (role) => {
    const create = jest.fn().mockResolvedValue({
      id: 901,
      created_at: new Date('2026-09-08T09:30:00.000Z'),
      is_answer: 1,
      content_type: 'text',
      is_ready: true,
      user: {
        id: 44,
        chat_id: 'customer-44',
        name: 'Customer',
        phone_number: '',
        is_block: false,
        is_online: true,
        action: { is_telegram_user: false },
      },
    });
    const tx = {
      tickets: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      messages: { create },
      users: { update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      tickets: {
        findUnique: jest.fn().mockResolvedValue({
          id: 77,
          user_id: 44,
          operator_id: role === 'SUPER_ADMIN' ? 9 : null,
          user: { action: { is_telegram_user: false } },
        }),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
      messages: { count: jest.fn().mockResolvedValue(0) },
      operators: { findMany: jest.fn().mockResolvedValue([{ id: 5 }]) },
    };
    const emitted: Array<{ room: string; event: string }> = [];
    const server = {
      in: (room: string) => ({ fetchSockets: async () => [{
        data: { principal: { user_id: 5, exp: Math.floor(Date.now()/1000)+900 } },
        emit: (event: string) => emitted.push({ room, event }), disconnect: jest.fn(),
      }] }),
    };
    registerSocketSessions(server as any, { validate: jest.fn().mockResolvedValue(undefined) } as any, { tickets: {findUnique: async () => ({ operator_id: 5, user_id: 44 })} });
    const ticketHelper = { notification: jest.fn().mockResolvedValue(undefined) };
    const handler = new OperatorMessageHendler(
      prisma as any,
      { get: jest.fn().mockReturnValue('https://files.example') } as any,
      ticketHelper as any,
    );
    const client = {
      id: 'operator-socket',
      user: { user_id: 5, name: 'Operator', role },
      handshake: { headers: {} },
    } as any;

    const result = await handler.sendMessage({ ticket_id: 77, message: 'Assalomu alaykum' }, client, server as any);

    expect(result).toMatchObject({ ok: true, data: { id: 901, ticket_id: 77 } });
    const mutation = (tx.tickets.updateMany.mock.calls as any)[0][0];
    expect(mutation.where.deleted).toBe(false);
    if (role === 'SUPER_ADMIN') {
      expect(mutation.data).not.toHaveProperty('operator_id');
      expect(mutation.where).not.toHaveProperty('OR');
    } else expect(mutation.data.operator_id).toBe(5);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ ticket_id: 77, user_id: 44, operator_id: 5 }),
      }),
    );
    await new Promise(resolve => setImmediate(resolve));
    expect(emitted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ room: 'operator:5', event: 'newMessage' }),
        expect.objectContaining({ room: 'user:44', event: 'newMessage' }),
      ]),
    );
  });
});
