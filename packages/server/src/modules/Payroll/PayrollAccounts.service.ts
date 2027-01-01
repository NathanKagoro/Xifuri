import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { ACCOUNT_TYPE } from '@/constants/accounts';
import { Account } from '@/modules/Accounts/models/Account.model';
import { AccountRepository } from '@/modules/Accounts/repositories/Account.repository';
import { ServiceError } from '@/modules/Items/ServiceError';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import type { Deduction, PaymentKind } from './Payroll.types';

const PAYMENT_ACCOUNT_TYPES = [
  ACCOUNT_TYPE.CASH,
  ACCOUNT_TYPE.BANK,
  ACCOUNT_TYPE.CREDIT_CARD,
  ACCOUNT_TYPE.OTHER_CURRENT_ASSET,
];

/** The accounts of the payroll, made when they are first needed. */
@Injectable()
export class PayrollAccounts {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly tenancyContext: TenancyContext,

    @Inject(Account.name)
    private readonly accountModel: TenantModelProxy<typeof Account>,
  ) {}

  public async getExpenseAccounts(trx: Knex.Transaction) {
    const { salaries, contributions } =
      await this.accountRepository.findOrCreatePayrollAccounts(trx);

    return { salaries: salaries.id, contributions: contributions.id };
  }

  /** What is owed after a payroll is approved, by the one that it is for. */
  public async getPayableAccounts(
    trx: Knex.Transaction,
  ): Promise<Record<PaymentKind, number>> {
    const { payable } =
      await this.accountRepository.findOrCreatePayrollAccounts(trx);

    return Object.fromEntries(
      Object.entries(payable).map(([kind, account]) => [kind, account.id]),
    ) as Record<PaymentKind, number>;
  }

  /** The payroll is in the currency of the company, and so is its payment. */
  public async validatePaymentAccount(accountId: number) {
    const account = await this.accountModel().query().findById(accountId);
    const { baseCurrency } = await this.tenancyContext.getTenantMetadata();

    if (
      !account ||
      !account.active ||
      account.currencyCode !== baseCurrency ||
      !account.isAccountType(PAYMENT_ACCOUNT_TYPES)
    ) {
      throw new ServiceError('PAYROLL_PAYMENT_ACCOUNT_INVALID');
    }
  }

  public async validateDeductionAccounts(deductions: Deduction[]) {
    const ids = [
      ...new Set(deductions.map(({ accountId }) => accountId).filter(Boolean)),
    ];
    if (ids.length === 0) return;

    const { baseCurrency } = await this.tenancyContext.getTenantMetadata();
    const accounts = await this.accountModel()
      .query()
      .whereIn('id', ids)
      .where({ currencyCode: baseCurrency, active: true });

    // The accounts of customers and suppliers need to know who it is from.
    const isAllowed = accounts.every(
      (account) =>
        !account.isAccountType([
          ACCOUNT_TYPE.ACCOUNTS_RECEIVABLE,
          ACCOUNT_TYPE.ACCOUNTS_PAYABLE,
        ]),
    );
    if (accounts.length !== ids.length || !isAllowed) {
      throw new ServiceError('PAYROLL_DEDUCTION_ACCOUNT_INVALID');
    }
  }
}
