import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { MAIL_OUTBOX_QUEUE, MAIL_TRANSPORTER_PROVIDER } from './Mail.constants';
import { MailOutbox, MailOutboxProcessor } from './MailOutbox.service';
import { MailTransporter } from './MailTransporter.service';

@Module({
  imports: [BullModule.registerQueue({ name: MAIL_OUTBOX_QUEUE })],
  providers: [
    {
      provide: MAIL_TRANSPORTER_PROVIDER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const username = configService.get('mail.username');
        const password = configService.get('mail.password');

        // Create reusable transporter object using the default SMTP transport.
        // Only pass `auth` when credentials are configured, so no-auth SMTP
        // relays (e.g. internal Postfix/SES) are not forced to authenticate.
        const transporter = createTransport({
          host: configService.get('mail.host'),
          port: configService.get('mail.port'),
          secure: configService.get('mail.secure'), // true for 465, false for other ports
          ...(username ? { auth: { user: username, pass: password } } : {}),
        });
        return transporter;
      },
    },
    MailTransporter,
    MailOutbox,
    MailOutboxProcessor,
  ],
  exports: [MAIL_TRANSPORTER_PROVIDER, MailTransporter, MailOutbox],
})
export class MailModule {}
