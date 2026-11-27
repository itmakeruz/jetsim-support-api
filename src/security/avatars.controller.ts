import { Controller, Get, NotFoundException, Param, Req, Res, UseGuards } from '@nestjs/common';
import { AtGuard } from '../auth/auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { promises as fs } from 'fs';
import { resolve, sep } from 'path';
const sharp: typeof import('sharp').default = require('sharp');

@Controller('operator/users')
@UseGuards(AtGuard)
export class AvatarsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':id/avatar')
  async download(@Param('id') rawId: string, @Req() req: any, @Res() res: any) {
    const id = Number(rawId), actor = req.user;
    if (!Number.isSafeInteger(id) || id <= 0 || actor?.type !== 'operator' || !Number.isSafeInteger(actor?.user_id) || actor.user_id <= 0) throw new NotFoundException();
    const user = await this.prisma.users.findFirst({
      where: { id, ...(actor.role === 'SUPER_ADMIN' ? {} : { tickets: { some: { operator_id: actor.user_id, deleted: false } } }) },
      select: { photo: true },
    });
    let relative = user?.photo;
    if (!relative) throw new NotFoundException();
    // Historical records can contain a local file path or its former absolute URL.
    try { if (/^https?:\/\//i.test(relative)) relative = decodeURIComponent(new URL(relative).pathname); } catch { throw new NotFoundException(); }
    relative = relative.replace(/^\//, '');
    if (!relative.startsWith('files/') || relative.includes('..') || relative.includes('\\') || relative.includes('\0')) throw new NotFoundException();
    for (const root of [resolve(process.cwd(), 'private/files'), resolve(process.cwd(), 'files')]) {
      try {
        const realRoot = await fs.realpath(root);
        const file = await fs.realpath(resolve(root, relative.slice('files/'.length)));
        if (!file.startsWith(realRoot + sep)) continue;
        const stat = await fs.stat(file);
        if (!stat.isFile() || stat.size > 5 * 1024 * 1024) continue;
        const image = sharp(await fs.readFile(file), { limitInputPixels: 25000000 });
        const meta = await image.metadata();
        if (!['jpeg', 'png', 'webp'].includes(meta.format || '')) continue;
        const buffer = await image.rotate().resize(256, 256, { fit: 'cover', withoutEnlargement: true }).webp().toBuffer();
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.type('image/webp');
        return res.send(buffer);
      } catch { /* Do not expose internal paths or fetch external URLs. */ }
    }
    throw new NotFoundException();
  }
}
