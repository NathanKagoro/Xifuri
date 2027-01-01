import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { AutoIncrementOrdersService } from '@/modules/AutoIncrementOrders/AutoIncrementOrders.service';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SaleReceipt } from '../models/SaleReceipt';

@Injectable()
export class SaleReceiptIncrement {
  constructor(
    private readonly autoIncrementOrdersService: AutoIncrementOrdersService,

    @Inject(SaleReceipt.name)
    private readonly model: TenantModelProxy<typeof SaleReceipt>,
  ) {}

  /** Checks whether the given number is used already. */
  private isTaken =
    (trx?: Knex.Transaction) =>
    async (number: string): Promise<boolean> =>
      !!(await this.model().query(trx).findOne('receiptNumber', number));

  /**
   * Retrieve the next unique receipt number.
   * @param  {number} tenantId - Tenant id.
   * @return {string}
   */
  public getNextReceiptNumber(): Promise<string> {
    return this.autoIncrementOrdersService.getNextTransactionNumber(
      'sales_receipts',
      undefined,
      this.isTaken(),
    );
  }

  /**
   * Increment the receipt next number.
   * @param {number} tenantId -
   */
  public incrementNextReceiptNumber() {
    return this.autoIncrementOrdersService.incrementSettingsNextNumber(
      'sales_receipts',
      undefined,
      this.isTaken(),
    );
  }
}
