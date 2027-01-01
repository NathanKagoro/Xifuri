import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { AutoIncrementOrdersService } from '../../AutoIncrementOrders/AutoIncrementOrders.service';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SaleInvoice } from '../models/SaleInvoice';

@Injectable()
export class SaleInvoiceIncrement {
  constructor(
    private readonly autoIncrementOrdersService: AutoIncrementOrdersService,

    @Inject(SaleInvoice.name)
    private readonly model: TenantModelProxy<typeof SaleInvoice>,
  ) {}

  /** Checks whether the given number is used already. */
  private isTaken =
    (trx?: Knex.Transaction) =>
    async (number: string): Promise<boolean> =>
      !!(await this.model().query(trx).findOne('invoiceNo', number));

  /**
   * Retrieves the next unique invoice number.
   * @param {number} tenantId - Tenant id.
   * @return {Promise<string>}
   */
  public getNextInvoiceNumber(trx?: Knex.Transaction): Promise<string> {
    return this.autoIncrementOrdersService.getNextTransactionNumber(
      'sales_invoices',
      trx,
      this.isTaken(trx),
    );
  }

  /**
   * Increment the invoice next number.
   * @param {number} tenantId -
   */
  public incrementNextInvoiceNumber(trx?: Knex.Transaction) {
    return this.autoIncrementOrdersService.incrementSettingsNextNumber(
      'sales_invoices',
      trx,
      this.isTaken(trx),
    );
  }
}
