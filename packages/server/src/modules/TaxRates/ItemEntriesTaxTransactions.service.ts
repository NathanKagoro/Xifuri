import { Inject, Injectable } from '@nestjs/common';
import { keyBy, omit, sumBy } from 'lodash';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import { getDocumentDiscountShare } from './documentDiscount';
import { TaxRateModel } from './models/TaxRate.model';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { FeaturesManager } from '../Features/FeaturesManager';
import { Features } from '@/common/types/Features';

@Injectable()
export class ItemEntriesTaxTransactions {
  constructor(
    @Inject(ItemEntry.name)
    private itemEntryModel: TenantModelProxy<typeof ItemEntry>,

    @Inject(TaxRateModel.name)
    private taxRateModel: TenantModelProxy<typeof TaxRateModel>,

    private readonly featuresManager: FeaturesManager,
  ) {}

  /**
   * Associates tax amount withheld to the model.
   * @param model
   * @returns
   */
  public assocTaxAmountWithheldFromEntries = (model: any) => {
    const toModels = (entries: any[]): ItemEntry[] =>
      entries.map((entry) => this.itemEntryModel().fromJson(entry));

    const documentDiscountShare = getDocumentDiscountShare(
      model,
      sumBy(toModels(model.entries), 'taxableAmount'),
    );
    model.entries = model.entries.map((entry) => ({
      ...entry,
      documentDiscountShare,
    }));
    const taxAmountWithheld = sumBy(toModels(model.entries), 'taxAmount');

    // Always set the amount, so removing the tax on edit clears the old value.
    model.taxAmountWithheld = taxAmountWithheld || 0;

    return model;
  };

  /**
   * Associates tax rate id from tax code to entries.
   * @param {any} entries
   */
  public assocTaxRateIdFromCodeToEntries = async (entries: any) => {
    const isSalesTaxEnabled = await this.featuresManager.accessible(
      Features.SALES_TAX,
    );
    if (!isSalesTaxEnabled) return entries;

    const entriesWithCode = entries.filter((entry) => entry.taxCode);
    const taxCodes = entriesWithCode.map((entry) => entry.taxCode);
    const foundTaxCodes = await this.taxRateModel()
      .query()
      .whereIn('code', taxCodes);

    const taxCodesMap = keyBy(foundTaxCodes, 'code');

    return entries.map((entry) => {
      if (entry.taxCode) {
        entry.taxRateId = taxCodesMap[entry.taxCode]?.id;
      }
      return entry;
    });
  };

  /**
   * Associates tax rate from tax id to entries.
   * @returns {Promise<ItemEntry[]>}
   */
  public assocTaxRateFromTaxIdToEntries = async (entries: ItemEntry[]) => {
    const isSalesTaxEnabled = await this.featuresManager.accessible(
      Features.SALES_TAX,
    );
    if (!isSalesTaxEnabled) return entries;

    const entriesWithId = entries.filter((e) => e.taxRateId);
    const taxRateIds = entriesWithId.map((e) => e.taxRateId);
    const foundTaxes = await this.taxRateModel()
      .query()
      .whereIn('id', taxRateIds);

    const taxRatesMap = keyBy(foundTaxes, 'id');

    return entries.map((entry) => {
      if (entry.taxRateId) {
        entry.taxRate = taxRatesMap[entry.taxRateId]?.rate;
      }
      return entry;
    });
  };

  /**
   * Prepares the DTO entries with the inclusive flag and their tax rates.
   * @param {any[]} entries
   * @param {boolean} isInclusiveTax
   * @returns {Promise<any[]>}
   */
  public assocTaxToEntries = async (
    entries: any[],
    isInclusiveTax?: boolean,
  ): Promise<any[]> => {
    const initialEntries = entries.map((entry) => ({
      ...entry,
      isInclusiveTax: !!isInclusiveTax,
    }));
    const withRateIds =
      await this.assocTaxRateIdFromCodeToEntries(initialEntries);
    const withRates = await this.assocTaxRateFromTaxIdToEntries(withRateIds);

    return withRates.map((entry) => omit(entry, ['taxCode']));
  };
}
