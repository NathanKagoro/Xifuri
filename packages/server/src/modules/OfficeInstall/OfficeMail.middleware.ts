import { Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';

/**
 * Says at once that there is no email account, rather than accepting an email
 * that can never leave the computer.
 */
@Injectable()
export class OfficeMailMiddleware implements NestMiddleware {
  constructor(private readonly configService: ConfigService) {}

  use(_req: Request, res: Response, next: NextFunction) {
    const isMissing =
      this.configService.get('office.enabled') &&
      !this.configService.get('mail.host');

    if (!isMissing) return next();

    res.status(400).json({
      statusCode: 400,
      errors: [
        {
          type: 'OFFICE_MAIL_NOT_SET_UP',
          message: 'Add the email account of the office first.',
        },
      ],
    });
  }
}
