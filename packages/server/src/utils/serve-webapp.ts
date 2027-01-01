import { join } from 'path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

const SERVER_PATHS = /^\/(api|socket|public|swagger|queues)(\/|$)/;

/** Serves the files of the webapp, and its page on every other address. */
export const serveWebapp = (app: NestExpressApplication, directory: string) => {
  app.useStaticAssets(directory, {
    index: false,
    setHeaders: (res, path) => {
      // The names of these files change with their content.
      res.setHeader(
        'Cache-Control',
        /[\\/]assets[\\/]/.test(path)
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      );
    },
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!['GET', 'HEAD'].includes(req.method) || SERVER_PATHS.test(req.path))
      return next();

    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(join(directory, 'index.html'));
  });
};
