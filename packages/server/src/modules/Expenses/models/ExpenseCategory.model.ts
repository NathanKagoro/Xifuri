import { Model } from 'objection';
import { BaseModel } from '@/models/Model';
import { getInclusiveTaxAmount } from '@/modules/TaxRates/utils';

export class ExpenseCategory extends BaseModel {
  public amount!: number;
  public allocatedCostAmount!: number;
  public expenseAccountId!: number;
  public projectId!: number;
  public description!: string;
  public taxRateId!: number | null;
  public taxRate!: number | null;

  /**
   * Table name
   */
  static get tableName() {
    return 'expense_transaction_categories';
  }

  /**
   * Virtual attributes.
   */
  static get virtualAttributes() {
    return ['unallocatedCostAmount', 'taxAmount', 'amountExcludingTax'];
  }

  /**
   * Remain unallocated landed cost.
   * @return {number}
   */
  get unallocatedCostAmount() {
    return Math.max(this.amount - this.allocatedCostAmount, 0);
  }

  /**
   * Tax included in the amount paid.
   * @returns {number}
   */
  get taxAmount() {
    return getInclusiveTaxAmount(this.amount, this.taxRate || 0);
  }

  /**
   * Amount paid without its tax, which is the cost of the business.
   * @returns {number}
   */
  get amountExcludingTax() {
    return this.amount - this.taxAmount;
  }

  /**
   * Relationship mapping.
   */
  static get relationMappings() {
    const { Account } = require('../../Accounts/models/Account.model');

    return {
      expenseAccount: {
        relation: Model.BelongsToOneRelation,
        modelClass: Account,
        join: {
          from: 'expense_transaction_categories.expenseAccountId',
          to: 'accounts.id',
        },
      },
    };
  }
}
