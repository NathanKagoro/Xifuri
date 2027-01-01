import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

export class WithholdingTaxReportQueryDto {
  @IsDateString()
  @ApiProperty({ example: '2027-01-01' })
  fromDate: string;

  @IsDateString()
  @ApiProperty({ example: '2027-01-31' })
  toDate: string;
}

export class WithholdingTaxReportRowDto {
  @ApiProperty({ description: 'The payment or expense id', example: 1 })
  paymentId: number;

  @ApiProperty({ enum: ['payment', 'expense'], example: 'payment' })
  type: 'payment' | 'expense';

  @ApiProperty({ example: '2027-01-05' })
  date: string;

  @ApiProperty({ example: 'Kilimanjaro Traders Ltd' })
  contactName: string;

  @ApiProperty({ nullable: true, type: String, example: '123-456-789' })
  contactTaxNumber: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'PAY-0001' })
  paymentNumber: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'WHT-0001' })
  certificateNo: string | null;

  @ApiProperty({
    description: 'The payment before the withheld tax, in the base currency',
  })
  paymentAmount: number;

  @ApiProperty({ description: 'The income tax withheld' })
  taxAmount: number;

  @ApiProperty({ description: 'The VAT withheld' })
  vatAmount: number;
}

export class WithholdingTaxReportGroupDto {
  @ApiProperty({ type: [WithholdingTaxReportRowDto] })
  rows: WithholdingTaxReportRowDto[];

  @ApiProperty()
  totalTaxAmount: number;

  @ApiProperty()
  totalVatAmount: number;
}

export class WithholdingTaxReportDto {
  @ApiProperty({ example: 'TZS' })
  currencyCode: string;

  @ApiProperty({ description: 'Tax that customers withheld from this company' })
  fromCustomers: WithholdingTaxReportGroupDto;

  @ApiProperty({ description: 'Tax this company withheld and owes to the TRA' })
  fromSuppliers: WithholdingTaxReportGroupDto;
}
