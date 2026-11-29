import type { Server } from 'node:http';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/app-config.js';
import { configureApp } from './configure-app.js';
import { serveWeb } from './serve-web.js';

// Long-lived connections (a call's SSE event stream, the OpenAI sideband socket) kept the old process alive when
// `nest start --watch` restarted it, so the new one found port 3000 still taken. Close them and exit promptly.
const forceExitAfterMs = 1500;

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  serveWeb(app);
  await app.listen(app.get(AppConfig).port);

  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(0), forceExitAfterMs).unref();
    (app.getHttpServer() as Server).closeAllConnections();
    void app.close().finally(() => process.exit(0));
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
await bootstrap();
