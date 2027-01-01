import { readFileSync } from 'fs';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import type { Browser } from 'puppeteer-core';
import type { PageProperties } from '@/libs/chromiumly/_types';

const IDLE_TIME = 60 * 1000;
const GOOGLE_FONTS =
  /<link[^>]+https:\/\/fonts\.(googleapis|gstatic)\.com[^>]*>/g;

const ATTACHMENT_LINK = /^https?:\/\/[^/]+(\/api\/attachment-files\/[\w.%-]+)$/;

const readFont = (style: 'normal' | 'italic') =>
  readFileSync(
    require.resolve(
      `@fontsource-variable/open-sans/files/open-sans-latin-wght-${style}.woff2`,
    ),
  ).toString('base64');

/**
 * Makes the PDFs with the browser of the computer (Edge or Chrome), for
 * installations without a Gotenberg server. It needs no internet.
 */
@Injectable()
export class LocalBrowserPdf implements OnModuleDestroy {
  private browser?: Promise<Browser>;
  private idleTimer?: NodeJS.Timeout;
  private fonts?: string;

  get isEnabled(): boolean {
    return !!process.env.PDF_BROWSER_PATH;
  }

  async convert(html: string, properties: PageProperties): Promise<Buffer> {
    const browser = await this.getBrowser();
    const context = await browser.createBrowserContext();

    try {
      const page = await context.newPage();
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);

      page.on('request', (request) => {
        const url = request.url();
        const file = ATTACHMENT_LINK.exec(url)?.[1];

        // Only the files of this installation, such as the logo. They are read
        // from this computer, since its address in the network can change.
        if (file) {
          const port = process.env.PORT || 3000;
          void request.continue({ url: `http://127.0.0.1:${port}${file}` });
        } else if (/^(data|about):/.test(url)) {
          void request.continue();
        } else {
          void request.abort();
        }
      });
      await page.setContent(this.embedFonts(html), { waitUntil: 'load' });

      const inches = (value?: number) => `${value ?? 0}in`;
      const { margins, size } = properties;

      return Buffer.from(
        await page.pdf({
          width: inches(size.width),
          height: inches(size.height),
          margin: {
            top: inches(margins?.top),
            bottom: inches(margins?.bottom),
            left: inches(margins?.left),
            right: inches(margins?.right),
          },
          landscape: properties.landscape,
          scale: properties.scale,
          preferCSSPageSize: properties.preferCssPageSize,
          printBackground: properties.printBackground,
        }),
      );
    } finally {
      await context.close();
      this.closeWhenIdle();
    }
  }

  async onModuleDestroy() {
    await this.close();
  }

  private embedFonts(html: string): string {
    if (!GOOGLE_FONTS.test(html)) return html;
    GOOGLE_FONTS.lastIndex = 0;

    this.fonts ??= (['normal', 'italic'] as const)
      .map(
        (style) =>
          `@font-face{font-family:"Open Sans";font-style:${style};font-weight:300 800;` +
          `src:url(data:font/woff2;base64,${readFont(style)}) format("woff2")}`,
      )
      .join('');

    return html
      .replace(GOOGLE_FONTS, '')
      .replace(/<\/head>/i, () => `<style>${this.fonts}</style></head>`);
  }

  private async getBrowser(): Promise<Browser> {
    clearTimeout(this.idleTimer);

    const current = await this.browser?.catch(() => undefined);
    if (current?.connected) return current;

    const { launch } = await import('puppeteer-core');
    this.browser = launch({
      executablePath: process.env.PDF_BROWSER_PATH,
      headless: true,
      args: [
        '--disable-extensions',
        '--disable-background-networking',
        '--no-first-run',
        ...(process.env.PDF_BROWSER_NO_SANDBOX === 'true'
          ? ['--no-sandbox']
          : []),
      ],
    });
    return this.browser;
  }

  private closeWhenIdle() {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => void this.close(), IDLE_TIME);
    this.idleTimer.unref();
  }

  private async close() {
    clearTimeout(this.idleTimer);
    const browser = await this.browser?.catch(() => undefined);
    this.browser = undefined;
    await browser?.close();
  }
}
