import { readFileSync } from 'node:fs';

/** Local-only API forwarding; production uses the existing business /api/ ingress. */
export function installAuthDevConfig() {
  const html = readFileSync(
    new URL('./install-auth-check.html', import.meta.url),
    'utf8',
  );
  const upstream =
    process.env.INSTALL_AUTH_API_ORIGIN || 'https://web.ddnsto.com';
  if (new URL(upstream).origin !== upstream || !upstream.startsWith('https://'))
    throw new Error('INSTALL_AUTH_API_ORIGIN must be an HTTPS origin');
  return {
    plugins: [
      {
        name: 'install-auth-development-check',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const path = new URL(req.url || '/', 'http://localhost').pathname;
            if (path.startsWith('/api/')) {
              if (
                !/^\/api\/auth\/install-scan\/(start|status|redeem|cancel)\/$/.test(
                  path,
                )
              ) {
                res.writeHead(404).end();
                return;
              }
              if (
                req.method !== 'POST' ||
                req.headers['x-install-request'] !== '1' ||
                (req.headers.origin &&
                  req.headers.origin !== `http://${req.headers.host}`)
              ) {
                res.writeHead(403).end();
                return;
              }
              try {
                let body = '';
                for await (const chunk of req) {
                  body += chunk;
                  if (Buffer.byteLength(body) > 2048) {
                    res.writeHead(413).end();
                    return;
                  }
                }
                const response = await fetch(upstream + path, {
                  method: 'POST',
                  body,
                  redirect: 'error',
                  headers: {
                    'Content-Type': 'application/json',
                    'X-Install-Request': '1',
                    Origin: upstream,
                  },
                  signal: AbortSignal.timeout(20_000),
                });
                res.writeHead(response.status, {
                  'Content-Type': 'application/json',
                  'Cache-Control': 'no-store',
                });
                res.end(await response.text());
              } catch {
                res.writeHead(502).end('{"error":"scan_failed"}');
              }
              return;
            }
            if (path !== '/__install-auth/') {
              next();
              return;
            }
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('X-Robots-Tag', 'noindex, nofollow');
            res.setHeader('Referrer-Policy', 'no-referrer');
            res.end(await server.transformIndexHtml(path, html));
          });
        },
      },
    ],
  };
}
