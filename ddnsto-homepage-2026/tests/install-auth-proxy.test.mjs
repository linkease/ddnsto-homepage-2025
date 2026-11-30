import test from 'node:test';
import assert from 'node:assert/strict';
import { installAuthDevConfig } from '../scripts/install-auth-dev.mjs';
import { createServer } from 'node:http';
import { once } from 'node:events';

test('development forwarding strips browser cookies and upstream Set-Cookie', async (t) => {
  const actualFetch = globalThis.fetch;
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, init });
    return new Response('{"status":"pending"}', {
      headers: { 'Set-Cookie': 'sessionid=must-not-leak' },
    });
  });
  let handler;
  installAuthDevConfig().plugins[0].configureServer({
    middlewares: {
      use(fn) {
        handler = fn;
      },
    },
  });
  const server = createServer(
    (req, res) => void handler(req, res, () => res.writeHead(404).end()),
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const response = await actualFetch(base + '/api/auth/install-scan/status/', {
    method: 'POST',
    headers: {
      'X-Install-Request': '1',
      Cookie: 'sessionid=console-a',
      Origin: base,
    },
    body: '{"proof":"fixture"}',
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(
    calls[0].url,
    'https://web.ddnsto.com/api/auth/install-scan/status/',
  );
  assert.equal(calls[0].init.headers.Cookie, undefined);
  assert.equal(calls[0].init.headers.Origin, 'https://web.ddnsto.com');
  assert.equal((await actualFetch(base + '/api/profile/')).status, 404);
  assert.equal(
    (
      await actualFetch(base + '/api/auth/install-scan/start/', {
        method: 'POST',
        headers: { 'X-Install-Request': '1', Origin: 'https://evil.invalid' },
      })
    ).status,
    403,
  );
  assert.equal(calls.length, 1);
});
