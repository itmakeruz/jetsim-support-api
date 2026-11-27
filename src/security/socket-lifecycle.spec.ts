jest.mock('../message-hendler/opanai', () => ({ createMessage: jest.fn() }));
import { SocketGateway } from '../app.gateway';
describe('support socket lifecycle after token rotation', () => {
  function setup(sockets: any[] = []) {
    const db: any = { operators: { update: jest.fn() } };
    const jwt: any = { verify: jest.fn().mockResolvedValue({ user_id: 5 }) };
    const sessions: any = { validate: jest.fn() };
    const gateway = new SocketGateway(db, sessions, jwt, {} as any, {} as any, {} as any, {} as any, {} as any);
    gateway.server = { in: () => ({ fetchSockets: async () => sockets }) } as any;
    return { gateway, db, jwt };
  }
  it('uses the refreshed handshake token instead of a stale polling header', async () => {
    const { gateway, jwt } = setup();
    await (gateway as any).jwtVerify({ handshake: { auth: { token: 'fresh' }, headers: { token: 'expired' } }, data: {} });
    expect(jwt.verify).toHaveBeenCalledWith('fresh');
  });
  it('marks an expired or revoked connection offline using its authenticated identity', async () => {
    const { gateway, db, jwt } = setup();
    jwt.verify.mockRejectedValue(new Error('expired'));
    await gateway.handleDisconnect({ id: 'old', data: { principal: { user_id: 5, exp: 1 } } } as any);
    expect(jwt.verify).not.toHaveBeenCalled();
    expect(db.operators.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { is_active: false } });
  });
  it('keeps the operator online if a refreshed connection already replaced the old socket', async () => {
    const { gateway, db } = setup([{ id: 'new' }]);
    await gateway.handleDisconnect({ id: 'old', data: { principal: { user_id: 5 } } } as any);
    expect(db.operators.update).not.toHaveBeenCalled();
  });
});
