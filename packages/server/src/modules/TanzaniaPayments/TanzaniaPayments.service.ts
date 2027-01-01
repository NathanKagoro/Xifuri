import { randomBytes, timingSafeEqual } from 'crypto';
import type { Knex } from 'knex';
import * as moment from 'moment';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ServiceError } from '@/modules/Items/ServiceError';
import { AccountRepository } from '@/modules/Accounts/repositories/Account.repository';
import { CreatePaymentReceivedService } from '@/modules/PaymentReceived/commands/CreatePaymentReceived.serivce';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { UnitOfWork } from '@/modules/Tenancy/TenancyDB/UnitOfWork.service';
import {
  GatewayPaymentResponseDto,
  PaymentGatewayResponseDto,
  PaymentOptionResponseDto,
  SavePaymentGatewayDto,
  StartGatewayPaymentDto,
} from './dtos/TanzaniaPayments.dto';
import { GatewayCredentialsCryptoService } from './GatewayCredentialsCrypto.service';
import { AzamPayGateway } from './gateways/AzamPayGateway';
import { ClickPesaGateway } from './gateways/ClickPesaGateway';
import {
  GatewayRejectedError,
  GatewayUnreachableError,
  PaymentGateway,
} from './gateways/PaymentGateway';
import { PesapalGateway } from './gateways/PesapalGateway';
import { SelcomGateway } from './gateways/SelcomGateway';
import { GatewayPayment } from './models/GatewayPayment.model';
import { PaymentGatewayAccount } from './models/PaymentGatewayAccount.model';
import { normalizeTanzanianPhone, suggestMobileNetwork } from './phone';
import {
  GatewayCallbackInput,
  GatewayContext,
  GatewayPaymentStatus,
  GatewayStatusResult,
  PaymentGatewayName,
  TZ_PAYMENT_ERRORS,
} from './TanzaniaPayments.types';

const CURRENCY = 'TZS';
const MAX_REQUESTS = 5;
const REQUESTS_WINDOW_MINUTES = 10;

/** Optional keys, the gateway works without them. */
const OPTIONAL_FIELDS = ['checksumKey'];

@Injectable()
export class TanzaniaPaymentsService {
  private readonly gateways: PaymentGateway[];

  constructor(
    azamPay: AzamPayGateway,
    clickPesa: ClickPesaGateway,
    selcom: SelcomGateway,
    pesapal: PesapalGateway,
    private readonly crypto: GatewayCredentialsCryptoService,
    private readonly configService: ConfigService,
    private readonly tenancyContext: TenancyContext,
    private readonly uow: UnitOfWork,
    private readonly accountRepository: AccountRepository,
    private readonly createPaymentReceived: CreatePaymentReceivedService,

    @Inject(PaymentGatewayAccount.name)
    private readonly accountModel: TenantModelProxy<
      typeof PaymentGatewayAccount
    >,
    @Inject(GatewayPayment.name)
    private readonly paymentModel: TenantModelProxy<typeof GatewayPayment>,

    @Inject(SaleInvoice.name)
    private readonly saleInvoiceModel: TenantModelProxy<typeof SaleInvoice>,
  ) {
    this.gateways = [azamPay, clickPesa, selcom, pesapal];
  }

  /** Lists every gateway with its settings, without the keys. */
  public async getGateways(): Promise<PaymentGatewayResponseDto[]> {
    const accounts = await this.accountModel().query();
    const tenant = await this.tenancyContext.getTenant();

    return this.gateways.map((gateway) => {
      const account = accounts.find((a) => a.gateway === gateway.name);
      const credentials = account
        ? this.crypto.decrypt(account.credentials)
        : {};

      return {
        gateway: gateway.name,
        networks: gateway.networks,
        hostedPage: gateway.hostedPage,
        enabled: !!account?.enabled,
        sandbox: account ? !!account.sandbox : true,
        credentialFields: gateway.credentialFields,
        savedFields: Object.keys(credentials),
        depositAccountId: account?.depositAccountId ?? null,
        callbackUrl: account
          ? this.getCallbackUrl(tenant.organizationId, account)
          : null,
      };
    });
  }

  /** Saves the settings of a gateway. */
  public async saveGateway(
    name: PaymentGatewayName,
    dto: SavePaymentGatewayDto,
  ): Promise<void> {
    const gateway = this.getGateway(name);
    const account = await this.accountModel()
      .query()
      .findOne({ gateway: name });
    const credentials = account ? this.crypto.decrypt(account.credentials) : {};

    for (const field of gateway.credentialFields) {
      const value = dto.credentials?.[field];

      if (typeof value === 'string' && value.trim()) {
        credentials[field] = value.trim();
      }
    }
    const missing = gateway.credentialFields.filter(
      (field) => !credentials[field] && !OPTIONAL_FIELDS.includes(field),
    );
    if (dto.enabled && missing.length > 0) {
      throw new ServiceError(
        TZ_PAYMENT_ERRORS.GATEWAY_CREDENTIALS_MISSING,
        null,
        { missing },
      );
    }
    const attributes = {
      enabled: dto.enabled,
      sandbox: dto.sandbox,
      credentials: this.crypto.encrypt(credentials),
      depositAccountId: dto.depositAccountId ?? null,
    };
    if (account) {
      await this.accountModel().query().findById(account.id).patch(attributes);
    } else {
      await this.accountModel()
        .query()
        .insert({
          ...attributes,
          gateway: name,
          callbackToken: randomBytes(32).toString('hex'),
        });
    }
  }

  /** Lists what a customer can pay with. */
  public async getPaymentOptions(): Promise<PaymentOptionResponseDto[]> {
    const accounts = await this.accountModel().query().where('enabled', true);
    const enabled = accounts.map((account) => account.gateway);

    return this.gateways
      .filter((gateway) => enabled.includes(gateway.name))
      .map(({ name, networks, hostedPage }) => ({
        gateway: name,
        networks,
        hostedPage,
      }));
  }

  /** Lists the gateway payments of an invoice, the newest first. */
  public async getInvoicePayments(
    saleInvoiceId: number,
  ): Promise<GatewayPaymentResponseDto[]> {
    const payments = await this.paymentModel()
      .query()
      .where({ saleInvoiceId })
      .orderBy('id', 'desc');

    return payments.map((payment) => this.toResponse(payment));
  }

  /** Starts a payment of the given invoice. */
  public async startInvoicePayment(
    saleInvoiceId: number,
    dto: StartGatewayPaymentDto,
    returnUrl: string,
  ): Promise<GatewayPaymentResponseDto> {
    const gateway = this.getGateway(dto.gateway);
    const account = await this.getEnabledAccount(dto.gateway);
    const phone = normalizeTanzanianPhone(dto.phone);

    if (!phone) {
      throw new ServiceError(TZ_PAYMENT_ERRORS.INVALID_PHONE);
    }
    const network = gateway.hostedPage
      ? null
      : (dto.network ?? suggestMobileNetwork(phone));

    if (!gateway.hostedPage && !gateway.networks.includes(network)) {
      throw new ServiceError(TZ_PAYMENT_ERRORS.NETWORK_NOT_SUPPORTED);
    }
    const invoice = await this.saleInvoiceModel()
      .query()
      .findById(saleInvoiceId)
      .withGraphFetched('customer')
      .throwIfNotFound();

    if (!invoice.isDelivered || invoice.dueAmount <= 0) {
      throw new ServiceError(TZ_PAYMENT_ERRORS.INVOICE_NOT_PAYABLE);
    }
    if (invoice.currencyCode !== CURRENCY) {
      throw new ServiceError(TZ_PAYMENT_ERRORS.CURRENCY_NOT_SUPPORTED);
    }
    // Mobile money only moves whole shillings.
    const wholeDueAmount = Math.ceil(invoice.dueAmount);
    const amount = dto.amount ?? wholeDueAmount;

    if (amount > wholeDueAmount) {
      throw new ServiceError(TZ_PAYMENT_ERRORS.AMOUNT_EXCEEDS_DUE);
    }
    await this.assertRequestsLimit(saleInvoiceId);

    const tenant = await this.tenancyContext.getTenant();
    const payment = await this.paymentModel()
      .query()
      .insertAndFetch({
        reference: `TZ${randomBytes(9).toString('hex').toUpperCase()}`,
        gateway: gateway.name,
        network,
        phone,
        saleInvoiceId,
        amount,
        currencyCode: CURRENCY,
        status: GatewayPaymentStatus.Pending,
      });
    try {
      const result = await gateway.initiate(this.getContext(account), {
        reference: payment.reference,
        amount,
        currency: CURRENCY,
        phone,
        network,
        description: `Invoice ${invoice.invoiceNo}`,
        customerName: invoice.customer.displayName,
        customerEmail: invoice.customer.email || this.getFallbackEmail(),
        callbackUrl: this.getCallbackUrl(tenant.organizationId, account),
        returnUrl,
      });
      // The callback may already have completed the payment, keep its values.
      await this.paymentModel()
        .query()
        .findById(payment.id)
        .whereNull('transactionId')
        .patch({ transactionId: result.transactionId ?? null });

      return { ...this.toResponse(payment), redirectUrl: result.redirectUrl };
    } catch (error) {
      if (error instanceof GatewayRejectedError) {
        await this.markFailed(payment.reference, error.message);

        throw new ServiceError(
          TZ_PAYMENT_ERRORS.GATEWAY_REJECTED,
          error.message,
        );
      }
      // No clear answer: the customer may still get the prompt, so wait.
      if (error instanceof GatewayUnreachableError) {
        return this.toResponse(payment);
      }
      await this.markFailed(payment.reference, null);
      throw error;
    }
  }

  /** Asks the gateway about a pending payment and returns its status. */
  public async checkPayment(
    reference: string,
    saleInvoiceId?: number,
  ): Promise<GatewayPaymentResponseDto> {
    const payment = await this.paymentModel()
      .query()
      .findOne({ reference, ...(saleInvoiceId && { saleInvoiceId }) })
      .throwIfNotFound();

    if (payment.status === GatewayPaymentStatus.Pending) {
      try {
        await this.refreshPayment(payment);
      } catch (error) {
        if (
          !(error instanceof GatewayUnreachableError) &&
          !(error instanceof GatewayRejectedError)
        ) {
          throw error;
        }
      }
    }
    return this.toResponse(
      await this.paymentModel().query().findById(payment.id),
    );
  }

  /** Handles a gateway callback. */
  public async handleCallback(
    name: PaymentGatewayName,
    token: string,
    input: GatewayCallbackInput,
  ): Promise<void> {
    const gateway = this.getGateway(name);
    const account = await this.accountModel()
      .query()
      .findOne({ gateway: name });

    if (!account || !this.isSameToken(account.callbackToken, token)) {
      throw this.invalidCallback();
    }
    let callback;
    try {
      callback = await gateway.readCallback(this.getContext(account), input);
    } catch (error) {
      if (error instanceof GatewayRejectedError) throw this.invalidCallback();
      throw error;
    }
    const payment = await this.paymentModel()
      .query()
      .findOne({ reference: callback.reference, gateway: name });

    if (!payment) {
      throw this.invalidCallback();
    }
    if (callback.verified) {
      await this.applyStatus(payment.reference, callback.verified);
    } else {
      await this.refreshPayment(payment);
    }
  }

  /** Applies the status that the gateway itself reports. */
  private async refreshPayment(payment: GatewayPayment): Promise<void> {
    const account = await this.accountModel()
      .query()
      .findOne({ gateway: payment.gateway })
      .throwIfNotFound();

    const result = await this.getGateway(payment.gateway).fetchStatus(
      this.getContext(account),
      payment.reference,
      payment.transactionId,
    );
    if (result) {
      await this.applyStatus(payment.reference, result);
    }
  }

  /** Applies a confirmed status to a payment. */
  private async applyStatus(
    reference: string,
    result: GatewayStatusResult,
  ): Promise<void> {
    if (result.status === GatewayPaymentStatus.Failed) {
      await this.markFailed(reference, result.message);
    }
    if (result.status === GatewayPaymentStatus.Succeeded) {
      await this.recordPayment(reference, result);
    }
  }

  /**
   * Records the received money on the invoice, once. Money that cannot be
   * recorded, such as for an invoice paid meanwhile, is kept for review.
   */
  private async recordPayment(
    reference: string,
    result: GatewayStatusResult,
  ): Promise<void> {
    try {
      await this.uow.withTransaction(async (trx: Knex.Transaction) => {
        // The lock makes simultaneous confirmations wait for each other.
        const payment = await this.paymentModel()
          .query(trx)
          .findOne({ reference })
          .forUpdate();

        if (this.isSettled(payment)) return;

        const isExpected =
          (result.amount === undefined ||
            result.amount === Number(payment.amount)) &&
          (!result.currency || result.currency === payment.currencyCode);

        if (!isExpected) {
          throw new ServiceError(
            'AMOUNT_MISMATCH',
            `Received ${result.currency ?? CURRENCY} ${result.amount}, expected ${payment.amount}.`,
          );
        }
        const invoice = await this.saleInvoiceModel()
          .query(trx)
          .findById(payment.saleInvoiceId)
          .throwIfNotFound();

        const paymentReceived =
          await this.createPaymentReceived.createPaymentReceived(
            {
              customerId: invoice.customerId,
              paymentDate: new Date(),
              // Ignores the shilling fraction added to the amount due.
              amount: this.getRecordedAmount(payment, invoice),
              exchangeRate: invoice.exchangeRate || 1,
              referenceNo: result.transactionId || payment.reference,
              statement: '',
              paymentMethod: 'mobile_money',
              depositAccountId: await this.getDepositAccountId(payment, trx),
              branchId: invoice.branchId,
              entries: [
                {
                  invoiceId: invoice.id,
                  paymentAmount: this.getRecordedAmount(payment, invoice),
                },
              ],
            },
            trx,
          );
        await this.paymentModel()
          .query(trx)
          .findById(payment.id)
          .patch({
            status: GatewayPaymentStatus.Succeeded,
            transactionId: result.transactionId || payment.transactionId,
            paymentReceiveId: paymentReceived.id,
            message: null,
          });
      });
    } catch (error) {
      if (!(error instanceof ServiceError)) throw error;

      await this.paymentModel()
        .query()
        .findOne({ reference })
        .whereNotIn('status', [
          GatewayPaymentStatus.Succeeded,
          GatewayPaymentStatus.Review,
        ])
        .patch({
          status: GatewayPaymentStatus.Review,
          message: (error.message || error.errorType).slice(0, 250),
        });
    }
  }

  /** Retrieves the amount to record, without the rounding to shillings. */
  private getRecordedAmount(
    payment: GatewayPayment,
    invoice: SaleInvoice,
  ): number {
    return payment.amount - invoice.dueAmount < 1
      ? Math.min(payment.amount, invoice.dueAmount)
      : payment.amount;
  }

  /** Marks a payment as failed unless its money already arrived. */
  private async markFailed(
    reference: string,
    message?: string | null,
  ): Promise<void> {
    await this.paymentModel()
      .query()
      .findOne({ reference })
      .where('status', GatewayPaymentStatus.Pending)
      .patch({
        status: GatewayPaymentStatus.Failed,
        message: message?.slice(0, 250) ?? null,
      });
  }

  /** Determines whether the payment money was already handled. */
  private isSettled(payment: GatewayPayment): boolean {
    return (
      payment.status === GatewayPaymentStatus.Succeeded ||
      payment.status === GatewayPaymentStatus.Review
    );
  }

  /** Stops repeated prompts to customers. */
  private async assertRequestsLimit(saleInvoiceId: number): Promise<void> {
    const since = moment()
      .subtract(REQUESTS_WINDOW_MINUTES, 'minutes')
      .toDate();
    const count = await this.paymentModel()
      .query()
      .where({ saleInvoiceId })
      .where('createdAt', '>', since)
      .resultSize();

    if (count >= MAX_REQUESTS) {
      throw new ServiceError(
        TZ_PAYMENT_ERRORS.TOO_MANY_REQUESTS,
        null,
        null,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Retrieves the account that receives the money. */
  private async getDepositAccountId(
    payment: GatewayPayment,
    trx: Knex.Transaction,
  ): Promise<number> {
    const account = await this.accountModel()
      .query(trx)
      .findOne({ gateway: payment.gateway });

    if (account?.depositAccountId) {
      return account.depositAccountId;
    }
    const clearing = await this.accountRepository.findOrCreateMobileMoney(trx);

    return clearing.id;
  }

  /** Retrieves the settings of an enabled gateway. */
  private async getEnabledAccount(
    gateway: PaymentGatewayName,
  ): Promise<PaymentGatewayAccount> {
    const account = await this.accountModel()
      .query()
      .findOne({ gateway, enabled: true });

    if (!account) {
      throw new ServiceError(TZ_PAYMENT_ERRORS.GATEWAY_NOT_CONFIGURED);
    }
    return account;
  }

  /** Finds a gateway by its name. */
  private getGateway(name: PaymentGatewayName): PaymentGateway {
    const gateway = this.gateways.find((item) => item.name === name);

    if (!gateway) {
      throw new ServiceError(TZ_PAYMENT_ERRORS.GATEWAY_NOT_CONFIGURED);
    }
    return gateway;
  }

  /** Decrypts the settings that a gateway request needs. */
  private getContext(account: PaymentGatewayAccount): GatewayContext {
    return {
      credentials: this.crypto.decrypt(account.credentials),
      sandbox: !!account.sandbox,
    };
  }

  /** Retrieves the address that the gateway notifies. */
  private getCallbackUrl(
    organizationId: string,
    account: PaymentGatewayAccount,
  ): string {
    const baseUrl = this.configService.get<string>('app.baseUrl');

    return `${baseUrl}/api/webhooks/tz-payments/${organizationId}/${account.gateway}/${account.callbackToken}`;
  }

  /** Email sent to gateways that require one for customers without an email. */
  private getFallbackEmail(): string {
    return (
      this.configService.get<string>('mail.from.address') ||
      'no-reply@example.com'
    );
  }

  /** Compares the callback token in constant time. */
  private isSameToken(expected: string, received: string): boolean {
    const a = Buffer.from(expected);
    const b = Buffer.from(String(received));

    return a.length === b.length && timingSafeEqual(a, b);
  }

  /** Error that hides why a callback was refused. */
  private invalidCallback(): ServiceError {
    return new ServiceError(
      TZ_PAYMENT_ERRORS.INVALID_CALLBACK,
      null,
      null,
      HttpStatus.FORBIDDEN,
    );
  }

  /** Transforms a payment to its response. */
  private toResponse(payment: GatewayPayment): GatewayPaymentResponseDto {
    return {
      reference: payment.reference,
      gateway: payment.gateway,
      status: payment.status,
      amount: payment.amount,
      message: payment.message ?? null,
    };
  }
}
