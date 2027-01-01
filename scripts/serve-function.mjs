// Serves the Netlify function on a port, for the checks in CI. Netlify does this part itself.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import handler from '../netlify/functions/api.mjs';
import dueWork from '../netlify/functions/due-work.mjs';

createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  // Netlify refuses larger requests, so a check that needs more has to fail here too.
  if (body.length > 4.5 * 1024 * 1024) return res.writeHead(413).end();
  if (req.url === '/run-due-work') return res.end(String((await dueWork()) ?? 'done'));
  const request = new Request(`http://localhost:3001${req.url}`, { method: req.method, headers: req.headers, body: body.length ? body : undefined });
  const waiting = [];
  const response = await handler(request, { ip: '203.0.113.7', deploy: { context: process.env.CONTEXT ?? 'production' }, waitUntil: (work) => waiting.push(work) });
  res.writeHead(response.status, [...response.headers].flat());
  if (response.body) Readable.fromWeb(response.body).pipe(res);
  else res.end();
  await Promise.all(waiting);
}).listen(3001);
