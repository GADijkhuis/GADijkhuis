import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { audienceToken, presenterToken, HandlerResult } from './server/token-handlers';

// Local development and self-hosting: read ABLY_*/PRESENTER_TOTP_SECRET from .env.local if it exists.
// On Vercel the variables come from the project settings and there is no such file.
try {
  process.loadEnvFile('.env.local');
} catch {
  // no .env.local: variables come from the real environment
}

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Token endpoints for the live presentations (Vercel serves the same handlers from /api/*.ts).
 * The Ably keys and the authenticator secret stay on the server; the browser only gets tokens.
 */
const tokenRoute = (handler: (body: unknown, env: NodeJS.ProcessEnv) => HandlerResult) =>
  (req: express.Request, res: express.Response) => {
    const result = handler(req.body, process.env);
    res.set('Cache-Control', 'no-store').status(result.status).json(result.body);
  };
app.post('/api/audience-token', express.json({ limit: '1kb' }), tokenRoute(audienceToken));
app.post('/api/presenter-token', express.json({ limit: '1kb' }), tokenRoute(presenterToken));
// Malformed or oversized bodies: answer with plain JSON instead of Express' HTML stack trace.
app.use('/api', (_error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(400).json({ error: 'invalid-request' });
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
