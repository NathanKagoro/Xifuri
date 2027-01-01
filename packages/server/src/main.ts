import './instrument'; // New Relic must load before Nest and every app module
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ClsMiddleware } from 'nestjs-cls';
import * as path from 'path';
import './utils/moment-mysql';
import { serveWebapp } from './utils/serve-webapp';
import { AppModule } from './modules/App/App.module';
import { NestExpressApplication } from '@nestjs/platform-express';

global.__public_dirname = path.join(__dirname, '..', 'public');
global.__static_dirname = path.join(__dirname, '../static');
global.__views_dirname = path.join(global.__static_dirname, '/views');
global.__images_dirname = path.join(global.__static_dirname, '/images');

// A forgotten promise, such as an email that can't be sent, must not end the
// work of everyone else.
process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error);
});

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });
  app.set('query parser', 'extended');
  app.setGlobalPrefix('/api');

  // An office computer serves the pages itself, without a web server.
  if (process.env.WEBAPP_DIR) {
    serveWebapp(app, process.env.WEBAPP_DIR);
  }
  // create and mount the middleware manually here
  app.use(new ClsMiddleware({}).use);

  const config = new DocumentBuilder()
    .setTitle('Damana Accounting')
    .setDescription('Financial accounting software')
    .setVersion('1.0')
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('swagger', app, documentFactory);

  app.enableShutdownHooks();

  // The launcher of the office computer holds the input open while it runs.
  if (process.env.OFFICE_INSTALL === 'true') {
    process.stdin.resume().once('end', () => {
      setTimeout(() => process.exit(1), 20000).unref();
      void app.close().finally(() => process.exit(0));
    });
  }

  const port = process.env.PORT ?? 3000;
  await (process.env.HOST
    ? app.listen(port, process.env.HOST)
    : app.listen(port));
}
bootstrap();
