import { LocalBrowserPdf } from './LocalBrowserPdf.service';
import { PageProperties, PdfFormat } from '@/libs/chromiumly/_types';
import { ChromiumlyHtmlConvert } from './ChromiumlyHtmlConvert.service';
import { Injectable } from '@nestjs/common';

/** The size of an A4 paper in inches. */
const A4 = { width: 8.27, height: 11.7 };

@Injectable()
export class ChromiumlyTenancy {
  constructor(
    private readonly htmlConvert: ChromiumlyHtmlConvert,
    private readonly localBrowser: LocalBrowserPdf,
  ) {}

  /**
   * Converts the given HTML content to PDF.
   * @param {string} content
   * @param {PageProperties} properties
   * @param {PdfFormat} pdfFormat
   * @returns {Promise<Buffer>}
   */
  public convertHtmlContent(
    content: string,
    properties?: PageProperties,
    pdfFormat?: PdfFormat,
  ) {
    const parsedProperties = {
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      ...properties,
    };
    if (this.localBrowser.isEnabled) {
      return this.localBrowser.convert(content, {
        size: A4,
        printBackground: true,
        ...parsedProperties,
      });
    }
    return this.htmlConvert.convert(content, parsedProperties, pdfFormat);
  }
}
