import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { MailModule } from '@/modules/Mail/Mail.module';
import { MailOutboxProcessor } from '@/modules/Mail/MailOutbox.service';
import { TenancyModule } from '@/modules/Tenancy/Tenancy.module';
import { UsersModule } from '@/modules/UsersModule/Users.module';
import { OfficeFilesService } from './OfficeFiles.service';
import { OfficeInstallController } from './OfficeInstall.controller';
import { OfficeInstallService } from './OfficeInstall.service';
import { OfficeMailMiddleware } from './OfficeMail.middleware';

@Module({
  imports: [MailModule, TenancyModule, UsersModule],
  controllers: [OfficeInstallController],
  providers: [OfficeFilesService, OfficeInstallService, MailOutboxProcessor],
})
export class OfficeInstallModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(OfficeMailMiddleware).forRoutes(
      ...[
        'sale-invoices',
        'credit-notes',
        'sale-receipts',
        'payments-received',
        'sale-estimates',
      ].map((path) => ({
        path: `${path}/:id/mail`,
        method: RequestMethod.POST,
      })),
    );
  }
}
