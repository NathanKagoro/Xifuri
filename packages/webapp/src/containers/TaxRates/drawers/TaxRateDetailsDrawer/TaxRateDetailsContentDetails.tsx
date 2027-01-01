import { Intent, Tag } from '@blueprintjs/core';
import styled from 'styled-components';
import { useTaxRateDetailsContext } from './TaxRateDetailsContentBoot';
import { Card, DetailItem, DetailsMenu } from '@/components';
import { NS } from '@/constants/classes';
import { tx } from '@/lang/locale';

export function TaxRateDetailsContentDetails() {
  const { taxRate } = useTaxRateDetailsContext();

  return (
    <Card>
      <div>
        <TaxRateHeader>
          <TaxRateAmount>{taxRate?.rate}%</TaxRateAmount>
          {taxRate?.active ? (
            <TaxRateActiveTag round={false} intent={Intent.SUCCESS} minimal>
              {tx('Active')}
            </TaxRateActiveTag>
          ) : (
            <TaxRateActiveTag round={false} intent={Intent.NONE} minimal>
              {tx('Inactive')}
            </TaxRateActiveTag>
          )}
        </TaxRateHeader>
        <DetailsMenu direction={'horizantal'} minLabelSize={200}>
          <DetailItem label={tx('Tax Rate Name')} children={taxRate?.name} />
          <DetailItem label={tx('Code')} children={taxRate?.code} />
          <DetailItem
            label={tx('Description')}
            children={taxRate?.description || '-'}
          />
          <DetailItem
            label={tx('Non Recoverable')}
            children={
              taxRate?.isNonRecoverable ? (
                <Tag round={false} intent={Intent.SUCCESS} minimal>
                  {tx('Enabled')}
                </Tag>
              ) : (
                <Tag round={false} intent={Intent.NONE} minimal>
                  {tx('Disabled')}
                </Tag>
              )
            }
          />
          <DetailItem
            label={tx('Compound')}
            children={
              taxRate?.isCompound ? (
                <Tag round={false} intent={Intent.SUCCESS} minimal>
                  {tx('Enabled')}
                </Tag>
              ) : (
                <Tag round={false} intent={Intent.NONE} minimal>
                  {tx('Disabled')}
                </Tag>
              )
            }
          />
        </DetailsMenu>
      </div>
    </Card>
  );
}

const TaxRateHeader = styled(`div`)`
  margin-bottom: 1.25rem;
  display: flex;
  align-items: flex-start;
  margin-top: 0.25rem;
`;

const TaxRateAmount = styled('div')`
  line-height: 1;
  font-size: 30px;
  font-weight: 600;
  display: inline-block;
  color: var(--x-color-amount-text, #565b71);

  .${NS}-dark & {
    color: rgba(255, 255, 255, 0.9);
  }
`;

const TaxRateActiveTag = styled(Tag)`
  margin-top: auto;
  margin-bottom: auto;
  margin-left: 1rem;
`;
