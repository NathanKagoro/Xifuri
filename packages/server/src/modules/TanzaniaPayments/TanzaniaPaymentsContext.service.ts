import { Inject, Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { assertPaymentLinkAccessible } from '@/modules/PaymentLinks/payment-link.utils';
import { PaymentLink } from '@/modules/PaymentLinks/models/PaymentLink';
import { SystemUser } from '@/modules/System/models/SystemUser';
import { TenantModel } from '@/modules/System/models/TenantModel';

/** Opens the organization that a public request belongs to. */
@Injectable()
export class TanzaniaPaymentsContextService {
  constructor(
    private readonly clsService: ClsService,

    @Inject(PaymentLink.name)
    private readonly paymentLinkModel: typeof PaymentLink,

    @Inject(TenantModel.name)
    private readonly tenantModel: typeof TenantModel,

    @Inject(SystemUser.name)
    private readonly systemUserModel: typeof SystemUser,
  ) {}

  /** Opens the organization of a payment link and returns its invoice id. */
  public async openPaymentLink(linkId: string): Promise<number> {
    const paymentLink = await this.paymentLinkModel
      .query()
      .findOne('linkId', linkId)
      .where('resourceType', 'SaleInvoice')
      .throwIfNotFound();
    const tenant = await this.tenantModel
      .query()
      .findById(paymentLink.tenantId)
      .throwIfNotFound();

    assertPaymentLinkAccessible(
      paymentLink,
      tenant.organizationId,
      this.clsService.get<string>('organizationId'),
    );
    await this.openTenant(tenant);

    return paymentLink.resourceId;
  }

  /** Opens the organization of a gateway callback. */
  public async openOrganization(organizationId: string): Promise<void> {
    const tenant = await this.tenantModel
      .query()
      .findOne({ organizationId })
      .throwIfNotFound();

    await this.openTenant(tenant);
  }

  /** Runs the rest of the request as an active user of the organization. */
  private async openTenant(tenant: TenantModel): Promise<void> {
    const user = await this.systemUserModel
      .query()
      .findOne({ tenantId: tenant.id })
      .modify('active')
      .throwIfNotFound();

    this.clsService.set('organizationId', tenant.organizationId);
    this.clsService.set('userId', user.id);
  }
}
