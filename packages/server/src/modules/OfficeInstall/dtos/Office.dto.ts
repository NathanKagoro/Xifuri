import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class OfficeMailDto {
  @IsNotEmpty()
  @Matches(/^[a-z0-9.-]+$/i)
  @ApiProperty({ example: 'smtp.gmail.com' })
  host: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  @ApiProperty({ example: 465 })
  port: number;

  @IsBoolean()
  @ApiProperty({ description: 'Whether the connection starts with TLS' })
  secure: boolean;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'accounts@example.co.tz' })
  username?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Leave out to keep the saved one' })
  password?: string;

  @IsEmail()
  @ApiProperty({ example: 'accounts@example.co.tz' })
  fromAddress: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty({ example: 'Karibu Consulting' })
  fromName: string;
}
