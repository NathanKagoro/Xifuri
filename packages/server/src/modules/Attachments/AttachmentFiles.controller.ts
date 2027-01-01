import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { PublicRoute } from '@/modules/Auth/guards/jwt.guard';
import { LocalAttachmentStorage } from './LocalAttachmentStorage';

/** The types that a browser shows without running anything in them. */
const SAFE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
];

/** Opens the files kept on this server, through short-lived signed links. */
@Controller('attachment-files')
@ApiExcludeController()
@PublicRoute()
export class AttachmentFilesController {
  constructor(private readonly storage: LocalAttachmentStorage) {}

  @Get(':token')
  async openFile(@Param('token') token: string, @Res() res: Response) {
    const link = this.storage.readLink(token);
    const content = await this.storage.read(link.key);

    res.set({
      'Content-Type': SAFE_TYPES.includes(link.type)
        ? link.type
        : 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(
        link.name,
      )}`,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, no-store',
    });
    res.send(content);
  }
}
