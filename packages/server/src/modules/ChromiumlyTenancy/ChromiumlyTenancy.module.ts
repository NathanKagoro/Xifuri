import { LocalBrowserPdf } from './LocalBrowserPdf.service';
import { Module } from '@nestjs/common';
import { ChromiumlyHtmlConvert } from './ChromiumlyHtmlConvert.service';
import { ChromiumlyTenancy } from './ChromiumlyTenancy.service';

@Module({
  providers: [ChromiumlyHtmlConvert, LocalBrowserPdf, ChromiumlyTenancy],
  exports: [ChromiumlyHtmlConvert, ChromiumlyTenancy],
})
export class ChromiumlyTenancyModule {}
