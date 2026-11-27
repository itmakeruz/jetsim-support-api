import { Controller, Get, Req, Res, Param, UseGuards, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AtGuard } from '../auth/auth.guard';
import { resolve, sep } from 'path';
import { promises as fs } from 'fs';
@Controller('files')
@UseGuards(AtGuard)
export class AttachmentsController {
  constructor(private readonly prisma: PrismaService) {}
  @Get('{*path}')
  async download(@Req() req: any, @Res() res: any) {
    const relative = 'files/' + req.path.replace(/^.*?\/files\//,'');
    if (relative.includes('..') || relative.includes('\\')) throw new NotFoundException();
    const message = await this.prisma.messages.findFirst({ where: { deleted: false, message: { path: ['content'], equals: relative },
      tickets: req.user.type === 'operator' ? (req.user.role === 'SUPER_ADMIN' ? {} : { operator_id: req.user.user_id }) : { user: { chat_id: req.user.uuid } } }, select: { id: true } });
    if (!message) throw new NotFoundException();
    const root = resolve('private/files'), file = resolve('private',relative);
    if (!file.startsWith(root + sep)) throw new NotFoundException();
    try { await fs.access(file); } catch { throw new NotFoundException(); }
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    return res.download(file);
  }
}
