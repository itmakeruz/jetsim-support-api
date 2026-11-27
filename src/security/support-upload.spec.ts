jest.mock('../message-hendler/opanai', () => ({ createMessage: jest.fn() }));
jest.mock('../helper/file-upload.helper', () => ({ saveFileLocalFromBuffer: jest.fn().mockResolvedValue('support/test/file.webp') }));
import { AppService } from '../app.service';
import { saveFileLocalFromBuffer } from '../helper/file-upload.helper';
describe('support upload business permissions', () => {
  function setup() {
    const user = { id: 44, chat_id: 'customer', action: { is_telegram_user: false } };
    const db: any = {
      tickets: { findUnique: jest.fn().mockResolvedValue({ id: 7, user_id: 44, operator_id: 9, user }), updateMany: jest.fn().mockResolvedValue({ count: 1 }), update: jest.fn() },
      messages: { create: jest.fn().mockResolvedValue({ id: 10, created_at: new Date(), user }) },
      users: { update: jest.fn() }, operators: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new AppService({ server: {} } as any, db, {} as any, { get: jest.fn() } as any, { notification: jest.fn() } as any);
    return { service, db };
  }
  it.each(['image/webp', 'text/plain'])('allows a superadmin %s attachment without taking the assigned ticket', async mimetype => {
    const { service, db } = setup();
    await service.upload({ mimetype, buffer: Buffer.from('test') } as any, { ticket_id: 7 } as any, { user_id: 5, role: 'SUPER_ADMIN' }, 'ru');
    expect(db.tickets.updateMany.mock.calls[0][0].data).not.toHaveProperty('operator_id');
    expect(db.messages.create.mock.calls[0][0].data).toMatchObject({ operator_id: 5, user_id: 44, ticket_id: 7 });
    expect(saveFileLocalFromBuffer).toHaveBeenCalled();
  });
  it('rejects a regular operator after a competing claim before saving a file', async () => {
    const { service, db } = setup(); db.tickets.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.upload({ mimetype: 'image/webp' } as any, { ticket_id: 7 } as any, { user_id: 5, role: 'OPERATOR' }, 'ru')).rejects.toMatchObject({ status: 403 });
    expect(db.messages.create).not.toHaveBeenCalled();
  });
});
