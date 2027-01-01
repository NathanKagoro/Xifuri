import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Transporter } from 'nodemailer';
import { Mail } from './Mail';
import { MAIL_TRANSPORTER_PROVIDER } from './Mail.constants';
import { isOffline, MailOutbox } from './MailOutbox.service';

@Injectable()
export class MailTransporter {
  constructor(
    @Inject(MAIL_TRANSPORTER_PROVIDER)
    private readonly transporter: Transporter,
    private readonly configService: ConfigService,
    private readonly outbox: MailOutbox,
  ) {}

  async send(mail: Mail) {
    if (!this.configService.get('office.enabled')) {
      return this.transporter.sendMail(mail.mailOptions);
    }
    // The office has no email account, so invites are shared as links.
    if (!this.configService.get('mail.host')) return;

    try {
      return await this.transporter.sendMail(mail.mailOptions);
    } catch (error) {
      if (!isOffline(error)) throw error;
      await this.outbox.add(mail.mailOptions);
    }
  }
}
