import { BadRequestException } from '@nestjs/common';
const sharp: typeof import('sharp').default = require('sharp');
export async function validateAttachment(file: Express.Multer.File): Promise<string> {
  const b = file?.buffer;
  if (!b || b.length > 20*1024*1024) throw new BadRequestException('Invalid file size');
  try {
    const image = sharp(b, { limitInputPixels: 25000000 });
    const meta = await image.metadata();
    if (['png','jpeg','webp'].includes(meta.format || '')) {
      file.buffer = await image.rotate().webp().toBuffer(); file.mimetype = 'image/webp';
      return '.webp';
    }
  } catch {}
  if (b.subarray(0,5).toString() === '%PDF-') { file.mimetype = 'application/pdf'; return '.pdf'; }
  if (file.mimetype === 'text/plain' && !b.includes(0) && !/<(?:html|script|svg|iframe)\b/i.test(b.toString('utf8'))) return '.txt';
  throw new BadRequestException('Use JPEG, PNG, WebP, PDF or plain text');
}
