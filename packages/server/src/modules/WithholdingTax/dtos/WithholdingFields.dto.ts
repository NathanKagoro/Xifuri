import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ToNumber } from '@/common/decorators/Validators';

/**
 * How a payment was made, and the tax withheld from it.
 */
export class WithholdingFieldsDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({
    description: 'How the payment was made',
    example: 'mobile_money',
  })
  paymentMethod?: string;

  @IsOptional()
  @ToNumber()
  @IsNumber()
  @Min(0)
  @ApiPropertyOptional({
    description: 'Income tax withheld from the payment',
    example: 50000,
  })
  withholdingTaxAmount?: number;

  @IsOptional()
  @ToNumber()
  @IsNumber()
  @Min(0)
  @ApiPropertyOptional({
    description: 'VAT withheld from the payment',
    example: 60000,
  })
  withholdingVatAmount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({
    description: 'Number of the withholding tax certificate',
    example: 'WHT-0001',
  })
  withholdingCertificateNo?: string;
}
