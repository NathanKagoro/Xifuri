import { TaxRateDetailsContentActionsBar } from './TaxRateDetailsContentActionsBar';
import { TaxRateDetailsContentBoot } from './TaxRateDetailsContentBoot';
import { TaxRateDetailsContentDetails } from './TaxRateDetailsContentDetails';
import { DrawerBody, DrawerHeaderContent } from '@/components';
import { tx } from '@/lang/locale';

interface TaxRateDetailsContentProps {
  name: string;
  taxRateId: number;
}

export function TaxRateDetailsContent({
  name,
  taxRateId,
}: TaxRateDetailsContentProps) {
  return (
    <TaxRateDetailsContentBoot taxRateId={taxRateId}>
      <DrawerHeaderContent name={name} title={tx('Tax Rate Details')} />
      <TaxRateDetailsContentActionsBar />

      <DrawerBody>
        <TaxRateDetailsContentDetails />
      </DrawerBody>
    </TaxRateDetailsContentBoot>
  );
}
