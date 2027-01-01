import { Ledger } from '@/modules/Ledger/Ledger';
import {
  getWithheldTotal,
  splitWithheldEntries,
} from '@/modules/WithholdingTax/splitWithheldEntries';
import { pickWithheld } from '@/modules/WithholdingTax/validateWithheldAmount';
import { Knex } from 'knex';
import { AccountRepository } from '@/modules/Accounts/repositories/Account.repository';
import { ExpenseGL } from './ExpenseGL';
import { Inject, Injectable } from '@nestjs/common';
import { Expense } from '../models/Expense.model';
import { ILedger } from '@/modules/Ledger/types/Ledger.types';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';

@Injectable()
export class ExpenseGLEntriesService {
  /**
   * @param {TenantModelProxy<typeof Expense>} expense - Expense model.
   */
  constructor(
    @Inject(Expense.name)
    private readonly expense: TenantModelProxy<typeof Expense>,
    private readonly accountRepository: AccountRepository,
  ) {}

  /**
   * Retrieves the expense G/L of the given id.
   * @param {number} expenseId
   * @param {Knex.Transaction} trx - Knex transaction.
   * @returns {Promise<ILedger>}
   */
  public getExpenseLedgerById = async (
    expenseId: number,
    trx?: Knex.Transaction,
  ): Promise<ILedger> => {
    const expense = await this.expense()
      .query(trx)
      .findById(expenseId)
      .withGraphFetched('categories')
      .withGraphFetched('paymentAccount')
      .throwIfNotFound();

    // Find or create the tax payable account.
    const taxPayableAccount =
      await this.accountRepository.findOrCreateTaxPayable({}, trx);

    const ledger = this.getExpenseLedger(expense, taxPayableAccount.id);
    const payment = { ...pickWithheld(expense), amount: expense.totalAmount };

    if (getWithheldTotal(payment) <= 0) return ledger;

    const withheld =
      await this.accountRepository.findOrCreateWithheldFromSuppliers(trx);

    return new Ledger(
      splitWithheldEntries(ledger.getEntries(), payment, {
        paymentAccountId: expense.paymentAccountId,
        withholdingTaxAccountId: withheld.tax.id,
        withholdingVatAccountId: withheld.vat.id,
      }),
    );
  };

  /**
   * Retrieves the given expense ledger.
   * @param {Expense} expense - Expense model.
   * @param {number} taxPayableAccountId - Tax payable account id.
   * @returns {ILedger}
   */
  public getExpenseLedger = (
    expense: Expense,
    taxPayableAccountId: number,
  ): ILedger => {
    const expenseGL = new ExpenseGL(expense).setTaxPayableAccountId(
      taxPayableAccountId,
    );

    return expenseGL.getExpenseLedger();
  };
}
