import { TaxType } from '@/interfaces/TaxRates';
import { tx } from '@/lang/locale';

export const InclusiveButtonOptions = [
  { key: TaxType.Inclusive, label: tx('Inclusive of Tax') },
  { key: TaxType.Exclusive, label: tx('Exclusive of Tax') },
];
