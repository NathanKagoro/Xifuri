import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';
import { ToNumber } from '@/common/decorators/Validators';
import {
  GatewayPaymentStatus,
  MobileNetwork,
  PaymentGatewayName,
} from '../TanzaniaPayments.types';

export class SavePaymentGatewayDto {
  @ApiProperty({ description: 'Whether customers can pay with the gateway' })
  @IsBoolean()
  enabled: boolean;

  @ApiProperty({ description: 'Whether the test environment is used' })
  @IsBoolean()
  sandbox: boolean;

  @ApiPropertyOptional({
    description: 'Gateway keys. Fields that are left out keep their value.',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  @IsOptional()
  @IsObject()
  credentials?: Record<string, string>;

  @ApiPropertyOptional({
    description: 'Account that receives the payments',
    example: 1000,
  })
  @IsOptional()
  @ToNumber()
  @IsInt()
  depositAccountId?: number;
}

export class StartGatewayPaymentDto {
  @ApiProperty({ enum: PaymentGatewayName })
  @IsEnum(PaymentGatewayName)
  gateway: PaymentGatewayName;

  @ApiPropertyOptional({ enum: MobileNetwork })
  @IsOptional()
  @IsEnum(MobileNetwork)
  network?: MobileNetwork;

  @ApiProperty({ description: 'Customer phone', example: '0712345678' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone: string;

  @ApiPropertyOptional({
    description: 'Whole amount to pay, the amount due when empty',
    example: 50000,
  })
  @IsOptional()
  @ToNumber()
  @IsInt()
  @IsPositive()
  amount?: number;
}

export class PaymentGatewayResponseDto {
  @ApiProperty({ enum: PaymentGatewayName })
  gateway: PaymentGatewayName;

  @ApiProperty({ enum: MobileNetwork, isArray: true })
  networks: MobileNetwork[];

  @ApiProperty({ description: 'Whether the customer pays on a gateway page' })
  hostedPage: boolean;

  @ApiProperty() enabled: boolean;
  @ApiProperty() sandbox: boolean;

  @ApiProperty({ type: [String], description: 'Names of the required keys' })
  credentialFields: string[];

  @ApiProperty({ type: [String], description: 'Names of the saved keys' })
  savedFields: string[];

  @ApiProperty({ type: Number, nullable: true })
  depositAccountId: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Address to register in the gateway account',
  })
  callbackUrl: string | null;
}

export class PaymentOptionResponseDto {
  @ApiProperty({ enum: PaymentGatewayName })
  gateway: PaymentGatewayName;

  @ApiProperty({ enum: MobileNetwork, isArray: true })
  networks: MobileNetwork[];

  @ApiProperty() hostedPage: boolean;
}

export class GatewayPaymentResponseDto {
  @ApiProperty() reference: string;

  @ApiProperty({ enum: PaymentGatewayName })
  gateway: PaymentGatewayName;

  @ApiProperty({ enum: GatewayPaymentStatus })
  status: GatewayPaymentStatus;

  @ApiProperty() amount: number;

  @ApiPropertyOptional({ nullable: true, type: String })
  message?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  redirectUrl?: string | null;
}
