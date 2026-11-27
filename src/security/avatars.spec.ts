import { AvatarsController } from './avatars.controller';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
const sharp: typeof import('sharp').default = require('sharp');
describe('private support avatars', () => {
  const originalCwd = process.cwd();
  let root: string, controller: AvatarsController, db: any, response: any;
  const request = (role = 'OPERATOR') => ({ user: { type: 'operator', user_id: 5, role } });
  beforeEach(async () => {
    root = await fs.mkdtemp(join(tmpdir(), 'support-avatar-test-'));
    process.chdir(root);
    db = { users: { findFirst: jest.fn() } };
    controller = new AvatarsController(db);
    response = { setHeader: jest.fn(), type: jest.fn(), send: jest.fn() };
  });
  afterEach(async () => { process.chdir(originalCwd); jest.restoreAllMocks(); await fs.rm(root, { recursive: true, force: true }); });
  async function image(relative: string) {
    const file = join(root, relative); await fs.mkdir(join(file, '..'), { recursive: true });
    await fs.writeFile(file, await sharp({ create: { width: 4, height: 4, channels: 3, background: 'red' } }).png().toBuffer());
  }
  it('serves migrated avatars only through an assigned-ticket ACL', async () => {
    await image('private/files/support/44/avatar.png');
    db.users.findFirst.mockResolvedValue({ photo: 'files/support/44/avatar.png' });
    await controller.download('44', request(), response);
    expect(db.users.findFirst.mock.calls[0][0].where).toEqual({ id: 44, tickets: { some: { operator_id: 5, deleted: false } } });
    expect(response.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    expect(response.type).toHaveBeenCalledWith('image/webp');
    expect((await sharp(response.send.mock.calls[0][0]).metadata()).format).toBe('webp');
  });
  it('supports old default avatars without reopening public files', async () => {
    await image('files/44/default.jpg'); db.users.findFirst.mockResolvedValue({ photo: 'files/44/default.jpg' });
    await controller.download('44', request('SUPER_ADMIN'), response);
    expect(db.users.findFirst.mock.calls[0][0].where).toEqual({ id: 44 }); expect(response.send).toHaveBeenCalled();
  });
  it('does not serve another operator customer or accept client principals', async () => {
    db.users.findFirst.mockResolvedValue(null);
    await expect(controller.download('44', request(), response)).rejects.toMatchObject({ status: 404 });
    await expect(controller.download('44', { user: { type: 'client', uuid: '44' } }, response)).rejects.toMatchObject({ status: 404 });
    expect(db.users.findFirst).toHaveBeenCalledTimes(1); expect(response.send).not.toHaveBeenCalled();
  });
  it.each(['files/../secret.png', 'files/44/../../secret.png', 'https://example.test/not-files/avatar', 'files/44/evil.svg'])('rejects traversal and unsupported avatar data: %s', async photo => {
    if (photo.endsWith('.svg')) { await fs.mkdir(join(root, 'files/44'), { recursive: true }); await fs.writeFile(join(root, photo), '<svg onload="alert(1)"/>'); }
    db.users.findFirst.mockResolvedValue({ photo });
    await expect(controller.download('44', request('SUPER_ADMIN'), response)).rejects.toMatchObject({ status: 404 });
    expect(response.send).not.toHaveBeenCalled();
  });
  it('rejects symlinks escaping the file root', async () => {
    await image('outside/avatar.png'); await fs.mkdir(join(root, 'files/44'), { recursive: true });
    await fs.symlink(join(root, 'outside/avatar.png'), join(root, 'files/44/avatar.png'));
    db.users.findFirst.mockResolvedValue({ photo: 'files/44/avatar.png' });
    await expect(controller.download('44', request('SUPER_ADMIN'), response)).rejects.toMatchObject({ status: 404 });
    expect(response.send).not.toHaveBeenCalled();
  });
});
