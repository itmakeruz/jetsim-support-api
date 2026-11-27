import { createHash } from 'crypto';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../auth/auth.service';
describe('support legacy password migration', () => {
  const password = 'synthetic-test-password';
  function setup() {
    const user = { id: 7, first_name: 'Operator', enabled: true, role: 'OPERATOR', socket_id: null, password: createHash('md5').update(password).digest('hex') };
    const db: any = { operators: { findFirst: jest.fn().mockResolvedValue(user), update: jest.fn(async ({data}) => ({...user,...data})) } };
    const service = new AuthService(db, {signAsync: jest.fn().mockResolvedValue('synthetic-token')} as any, {server:{}} as any);
    return {db, service};
  }
  it('migrates a legacy hash only after a correct password', async () => {
    const {db,service}=setup();
    await service.login({login:'synthetic',password} as any,'ru');
    const hash=db.operators.update.mock.calls[0][0].data.password;
    expect(hash).toMatch(/^\$2/);expect(await bcrypt.compare(password,hash)).toBe(true);
  });
  it('does not replace a hash on an incorrect password', async () => {
    const {db,service}=setup();
    await expect(service.login({login:'synthetic',password:'wrong'} as any,'ru')).rejects.toMatchObject({status:400});
    expect(db.operators.update).not.toHaveBeenCalled();
  });
});
