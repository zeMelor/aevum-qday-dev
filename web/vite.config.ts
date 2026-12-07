import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  handleAudit,
  handleAutonomous,
  handleHealth,
  handleRelayAgreement,
  handleRelayClaim,
  handleRelayRegisterPayee,
  handleRelayStream,
} from './server/handlers';

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function aevumApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'aevum-local-api',
    configureServer(server) {
      // Expose loaded .env values (including server-side keys) into process.env for local dev
      for (const [k, v] of Object.entries(env)) {
        if (process.env[k] === undefined) {
          process.env[k] = v;
        }
      }

      server.middlewares.use('/api', async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        try {
          if (url === '/health' && req.method === 'GET') {
            const out = await handleHealth();
            return sendJson(res, out.status, out.body);
          }
          if (req.method === 'POST') {
            const body = (await readJsonBody(req)) as Record<string, unknown>;
            if (url === '/agent/audit') {
              const out = await handleAudit(body as unknown as Parameters<typeof handleAudit>[0]);
              return sendJson(res, out.status, out.body);
            }
            if (url === '/agent/autonomous') {
              const out = await handleAutonomous(
                body as unknown as Parameters<typeof handleAutonomous>[0]
              );
              return sendJson(res, out.status, out.body);
            }
            if (url === '/relay/register-payee') {
              const out = await handleRelayRegisterPayee(
                body as unknown as Parameters<typeof handleRelayRegisterPayee>[0]
              );
              return sendJson(res, out.status, out.body);
            }
            if (url === '/relay/agreement') {
              const out = await handleRelayAgreement(
                body as unknown as Parameters<typeof handleRelayAgreement>[0]
              );
              return sendJson(res, out.status, out.body);
            }
            if (url === '/relay/stream') {
              const out = await handleRelayStream(
                body as unknown as Parameters<typeof handleRelayStream>[0]
              );
              return sendJson(res, out.status, out.body);
            }
            if (url === '/relay/claim') {
              const out = await handleRelayClaim(
                body as unknown as Parameters<typeof handleRelayClaim>[0]
              );
              return sendJson(res, out.status, out.body);
            }
          }
          next();
        } catch (err) {
          sendJson(res, 500, { error: (err as Error).message });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), aevumApiPlugin(env)],
  };
});
