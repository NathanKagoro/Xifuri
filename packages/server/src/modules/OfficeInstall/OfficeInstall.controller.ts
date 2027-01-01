import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiCommonHeaders } from '@/common/decorators/ApiCommonHeaders';
import { OfficeMailDto } from './dtos/Office.dto';
import { OfficeInstallService } from './OfficeInstall.service';

/** The pages of the office computer. Not found on a hosted installation. */
@Controller('office')
@ApiTags('Office')
@ApiCommonHeaders()
export class OfficeInstallController {
  constructor(private readonly officeService: OfficeInstallService) {}

  @Get()
  @ApiOperation({ summary: 'Retrieves the state of the office computer.' })
  getOverview() {
    return this.officeService.getOverview();
  }

  @Post('backups')
  @HttpCode(202)
  @ApiOperation({ summary: 'Makes a backup.' })
  startBackup() {
    return this.officeService.startBackup();
  }

  @Get('backups/:name')
  @ApiOperation({ summary: 'Downloads a backup.' })
  async openBackup(@Param('name') name: string, @Res() res: Response) {
    const backup = await this.officeService.openBackup(name);

    res.attachment(name);
    backup.on('error', () => res.destroy()).pipe(res);
  }

  @Put('mail')
  @HttpCode(202)
  @ApiOperation({ summary: 'Saves the email account of the office.' })
  saveMail(@Body() mail: OfficeMailDto) {
    return this.officeService.saveMail(mail);
  }
}
