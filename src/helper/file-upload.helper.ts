import { validateAttachment } from '../security/attachment';
import { randomUUID } from 'crypto';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

export async function saveFileLocal(fileUrl: string, payload: any) {
  const url = new URL(fileUrl);
  if (url.protocol !== 'https:' || url.hostname !== 'api.telegram.org' || !url.pathname.startsWith('/file/bot')) {
    throw new Error('Unsupported file source');
  }
  const response = await axios.get(fileUrl, { responseType: 'arraybuffer', maxContentLength: 20 * 1024 * 1024, maxRedirects: 0, timeout: 30000 });
  return saveFileLocalFromBuffer({ buffer: Buffer.from(response.data), mimetype: String(response.headers['content-type'] || '') } as Express.Multer.File, payload);
}

export async function saveFileLocalFromBuffer(file: Express.Multer.File, payload: any) {
  // Fayl extension aniqlash
  const ext = await validateAttachment(file);
  payload.filename = randomUUID();

  // Papka yo‘lini tayyorlash
  const folderPath = path.join(process.cwd(), 'private', 'files', payload.folder);
  await fs.promises.mkdir(folderPath, { recursive: true, mode: 0o700 });

  // Fayl yo‘li
  const filePath = path.join(folderPath, payload.filename + ext);

  // Diskka yozish (BUFFERdan)
  await fs.promises.writeFile(filePath, file.buffer, { mode: 0o600 });

  // Nisbiy path qaytarish (DB uchun)
  return filePath.replace(path.join(process.cwd(), 'private') + '/', '');
}
