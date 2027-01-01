import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  PAYMENT_KINDS,
  PaymentKind,
  SDL_MODES,
  SdlMode,
  TAX_TYPES,
  TaxType,
} from '../Payroll.types';

const MAX_AMOUNT = 1e12;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export class AllowanceDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  @ApiProperty({ example: 'House allowance' })
  name: string;

  @IsNumber()
  @Min(0)
  @Max(MAX_AMOUNT)
  @ApiProperty({ example: 200000 })
  amount: number;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ description: 'Leaves the allowance out of the PAYE' })
  isTaxFree?: boolean;
}

export class DeductionDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  @ApiProperty({ example: 'Salary advance' })
  name: string;

  @IsNumber()
  @Min(0)
  @Max(MAX_AMOUNT)
  @ApiProperty({ example: 50000 })
  amount: number;

  @IsOptional()
  @IsInt()
  @ApiPropertyOptional({
    description: 'The account that it pays back, such as staff advances',
  })
  accountId?: number;
}

export class PayAmountsDto {
  @IsNumber()
  @Min(0)
  @Max(MAX_AMOUNT)
  @ApiProperty({ example: 1500000 })
  basicSalary: number;

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AllowanceDto)
  @ApiProperty({ type: [AllowanceDto] })
  allowances: AllowanceDto[];

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => DeductionDto)
  @ApiProperty({ type: [DeductionDto] })
  deductions: DeductionDto[];
}

export class EmployeeDto extends PayAmountsDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  @ApiProperty({ example: 'Asha Juma' })
  fullName: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @ApiPropertyOptional()
  employeeNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional()
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @ApiPropertyOptional({ description: 'TIN' })
  taxNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @ApiPropertyOptional()
  nssfNumber?: string;

  @ValidateIf((employee) => !!employee.email)
  @IsEmail()
  @ApiPropertyOptional()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  @ApiPropertyOptional()
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({ description: 'Bank or mobile money network' })
  bankName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @ApiPropertyOptional()
  bankAccount?: string;

  @IsISO8601()
  @ApiProperty({ example: '2026-01-01' })
  startDate: string;

  @ValidateIf((employee) => !!employee.endDate)
  @IsISO8601()
  @ApiPropertyOptional()
  endDate?: string;

  @IsIn(TAX_TYPES)
  @ApiProperty({ enum: TAX_TYPES })
  taxType: TaxType;

  @IsBoolean()
  @ApiProperty()
  paysNssf: boolean;

  @IsBoolean()
  @ApiProperty()
  hasStudentLoan: boolean;
}

export class CreatePayrollRunDto {
  @Matches(MONTH)
  @ApiProperty({ example: '2027-01' })
  month: string;
}

export class EditPayrollRunDto {
  @IsIn(SDL_MODES)
  @ApiProperty({ enum: SDL_MODES })
  sdlMode: SdlMode;
}

export class PayrollPaymentDto {
  @IsIn(PAYMENT_KINDS)
  @ApiProperty({ enum: PAYMENT_KINDS })
  kind: PaymentKind;

  @IsISO8601()
  @ApiProperty({ example: '2027-01-31' })
  paymentDate: string;

  @IsInt()
  @ApiProperty()
  paymentAccountId: number;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  @ApiPropertyOptional()
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({ description: 'Payment ID or control number' })
  referenceNo?: string;
}

class PayeBandDto {
  @IsNumber()
  @Min(0)
  @Max(MAX_AMOUNT)
  @ApiProperty({ example: 270000 })
  above: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  @ApiProperty({ example: 8 })
  rate: number;
}

const IsPercent = (): PropertyDecorator => (target, key) => {
  IsNumber()(target, key);
  Min(0)(target, key);
  Max(100)(target, key);
  ApiProperty({ description: 'In percent' })(target, key);
};

class RatesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PayeBandDto)
  @ApiProperty({ type: [PayeBandDto] })
  paye: PayeBandDto[];

  @IsPercent() secondJob: number;
  @IsPercent() nonResident: number;
  @IsPercent() nssfEmployee: number;
  @IsPercent() nssfEmployer: number;
  @IsPercent() sdl: number;
  @IsPercent() wcf: number;
  @IsPercent() studentLoan: number;

  @IsInt()
  @Min(0)
  @ApiProperty({ example: 10 })
  sdlMinimumEmployees: number;
}

export class PayrollRatesDto {
  @Matches(MONTH)
  @ApiProperty({ example: '2027-07' })
  effectiveFrom: string;

  @ValidateNested()
  @Type(() => RatesDto)
  @ApiProperty({ type: RatesDto })
  rates: RatesDto;
}
