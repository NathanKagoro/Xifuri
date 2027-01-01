import { ApiProperty } from '@nestjs/swagger';

export class InvoicePaymentProofDto {
  @ApiProperty({ description: 'The key of the file' })
  key: string;

  @ApiProperty({ description: 'The name of the file', example: 'slip.jpg' })
  originName: string;
}

export class InvoicePaymentTransactionDto {
  @ApiProperty({ description: 'The invoice ID', example: 1 })
  invoiceId: number;

  @ApiProperty({ description: 'The payment receive ID', example: 1 })
  paymentReceiveId: number;

  @ApiProperty({ description: 'The payment date', example: '2024-03-15' })
  paymentDate: string;

  @ApiProperty({
    description: 'The formatted payment date',
    example: '15/03/2024',
  })
  formattedPaymentDate: string;

  @ApiProperty({ description: 'The payment amount', example: 1000 })
  paymentAmount: number;

  @ApiProperty({
    description: 'The formatted payment amount',
    example: '$1,000.00',
  })
  formattedPaymentAmount: string;

  @ApiProperty({ description: 'The currency code', example: 'USD' })
  currencyCode: string;

  @ApiProperty({
    description: 'The payment receive number',
    example: 'RCV-001',
  })
  paymentNumber: string;

  @ApiProperty({
    description: 'The payment reference no.',
    example: 'REF-001',
    nullable: true,
  })
  paymentReferenceNo: string | null;

  @ApiProperty({
    description: 'How the payment was made',
    example: 'mobile_money',
    nullable: true,
    type: String,
  })
  paymentMethod: string | null;

  @ApiProperty({ description: 'The income tax withheld', example: 0 })
  withholdingTaxAmount: number;

  @ApiProperty({ description: 'The VAT withheld', example: 0 })
  withholdingVatAmount: number;

  @ApiProperty({
    description: 'The proof files of the payment',
    type: () => [InvoicePaymentProofDto],
  })
  attachments: InvoicePaymentProofDto[];

  @ApiProperty({ description: 'The invoice number', example: 'INV-001' })
  invoiceNumber: string;

  @ApiProperty({
    description: 'The invoice reference no.',
    example: 'REF-002',
    nullable: true,
  })
  invoiceReferenceNo: string | null;

  @ApiProperty({ description: 'The deposit account ID', example: 5 })
  depositAccountId: number;

  @ApiProperty({
    description: 'The deposit account name',
    example: 'Undeposited Funds',
  })
  depositAccountName: string;

  @ApiProperty({
    description: 'The deposit account slug',
    example: 'undeposited-funds',
  })
  depositAccountSlug: string;
}
