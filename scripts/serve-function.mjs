// Serves the Netlify function on a port, for the checks in CI. Netlify does this part itself.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import handler from '../backend/functions/api.mjs';
import dueWork from '../backend/functions/due-work.mjs';

createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  // Netlify refuses larger requests, so a check that needs more has to fail here too.
  if (body.length > 4.5 * 1024 * 1024) return res.writeHead(413).end();
  if (req.url === '/run-due-work') return res.end(String((await dueWork()) ?? 'done'));
  // Only the path and query are the caller's, so the address can never point anywhere else.
  const address = new URL('http://localhost:3001');
  const [path] = req.url.split('?');
  address.pathname = path;
  address.search = req.url.slice(path.length);
  const request = new Request(address, { method: req.method, headers: req.headers, body: body.length ? body : undefined });
  const waiting = [];
  const response = await handler(request, { ip: '203.0.113.7', deploy: { context: process.env.CONTEXT ?? 'production' }, waitUntil: (work) => waiting.push(work) });
  res.writeHead(response.status, [...response.headers].flat());
  if (response.body) Readable.fromWeb(response.body).pipe(res);
  else res.end();
  await Promise.all(waiting);
}).listen(3001);
