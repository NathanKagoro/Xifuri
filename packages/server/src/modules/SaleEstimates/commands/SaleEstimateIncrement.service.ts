import { AutoIncrementOrdersService } from '@/modules/AutoIncrementOrders/AutoIncrementOrders.service';
import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SaleEstimate } from '../models/SaleEstimate';

@Injectable()
export class SaleEstimateIncrement {
  constructor(
    private readonly autoIncrementOrdersService: AutoIncrementOrdersService,

    @Inject(SaleEstimate.name)
    private readonly model: TenantModelProxy<typeof SaleEstimate>,
  ) {}

  /** Checks whether the given number is used already. */
  private isTaken =
    (trx?: Knex.Transaction) =>
    async (number: string): Promise<boolean> =>
      !!(await this.model().query(trx).findOne('estimateNumber', number));

  /**
   * Retrieve the next unique estimate number.
   * @return {Promise<string>}
   */
  public getNextEstimateNumber(): Promise<string> {
    return this.autoIncrementOrdersService.getNextTransactionNumber(
      'sales_estimates',
      undefined,
      this.isTaken(),
    );
  }

  /**
   * Increment the estimate next number.
   */
  public incrementNextEstimateNumber() {
    return this.autoIncrementOrdersService.incrementSettingsNextNumber(
      'sales_estimates',
      undefined,
      this.isTaken(),
    );
  }
}
