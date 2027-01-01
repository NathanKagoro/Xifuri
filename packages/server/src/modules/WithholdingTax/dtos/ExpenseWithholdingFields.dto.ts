import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { WithholdingFieldsDto } from './WithholdingFields.dto';

/**
 * The tax withheld from an expense, and who it was withheld from.
 */
export class ExpenseWithholdingFieldsDto extends OmitType(
  WithholdingFieldsDto,
  ['paymentMethod'] as const,
) {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({
    description: 'The name of who was paid',
    example: 'Kariakoo Properties Ltd',
  })
  withholdingPayeeName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({
    description: 'The TIN of who was paid',
    example: '123-456-789',
  })
  withholdingPayeeTaxNumber?: string;
}
