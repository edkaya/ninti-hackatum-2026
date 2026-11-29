import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/**
 * In production (one Railway service) the API also serves the Angular build from WEB_DIST; every non-API GET falls
 * back to index.html so deep links work. In development the Angular dev server does this instead.
 */
export function serveWeb(app: NestExpressApplication, directory = process.env.WEB_DIST): void {
  if (!directory || !existsSync(join(directory, 'index.html'))) return;
  app.useStaticAssets(directory, { index: false, maxAge: '1h' });
  const index = join(directory, 'index.html');
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.method !== 'GET' || request.path.startsWith('/api')) return next();
    response.sendFile(index);
  });
}
