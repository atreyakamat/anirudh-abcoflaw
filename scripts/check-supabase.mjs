// Runs the built API against a Supabase with made-up data and checks what the practice depends on: files are stored
// and private, Supabase's own web API gives nothing away, the front desk never sees the lawyer's notes, and the
// automation switches survive a restart. Used by the "supabase" job in .github/workflows/ci.yml.
// It writes test records, so it refuses any Supabase that is not on this computer.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { openSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const { SUPABASE_URL, SUPABASE_PUBLIC_KEY, SCHEDULER_SECRET } = process.env;
assert.match(new URL(SUPABASE_URL).hostname, /^(127\.0\.0\.1|localhost)$/, 'This check is only for a Supabase on this computer');
const API = 'http://localhost:3001/api/v1';
const PDF = Buffer.from('%PDF-1.4\n% made-up file for a test\n%%EOF');

const db = new PrismaClient();

let server;
async function start() {
  const log = openSync('api.log', 'a');
  server = spawn('node', ['dist/main.js'], { cwd: 'backend', stdio: ['ignore', log, log] });
  for (let tries = 0; tries < 60; tries += 1) {
    if ((await fetch(`${API}/health/ready`).catch(() => null))?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('The API did not start');
}
const stop = () => new Promise((resolve) => (server.exitCode === null ? (server.once('exit', resolve), server.kill()) : resolve()));

async function call(path, { token, method = 'GET', body, headers = {} } = {}) {
  const isForm = body instanceof FormData;
  const response = await fetch(API + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body && !isForm ? JSON.stringify(body) : body,
  });
  const json = response.headers.get('content-type')?.includes('json') ? await response.json() : null;
  return { status: response.status, data: json?.data, response };
}
const signIn = async (username) => {
  const { data } = await call('/auth/mobile/login', { method: 'POST', body: { username, password: `${username}123` } });
  assert.ok(data?.accessToken, `${username} could not sign in`);
  return data.accessToken;
};
const passed = (what) => console.log(`ok  ${what}`);

try {
  await start();
  const [admin, lawyer, desk] = await Promise.all(['admin', 'lawyer', 'receptionist'].map(signIn));
  passed('staff sign in with their records in Supabase');

  const client = (await call('/clients', { token: desk, method: 'POST', body: { firstName: 'Asha', lastName: 'Example', email: `asha${Date.now()}@example.com`, phone: `+91${String(Date.now()).slice(-10)}` } })).data;
  const form = new FormData();
  form.set('file', new Blob([PDF], { type: 'application/pdf' }), 'Sale deed.pdf');
  const saved = await call(`/documents/upload?clientId=${client.id}`, { token: desk, method: 'POST', body: form });
  assert.equal(saved.status, 201, 'upload failed');
  const opened = await call(`/documents/${saved.data.id}/download`, { token: desk });
  assert.deepEqual(Buffer.from(await opened.response.arrayBuffer()), PDF);
  passed('a client file is saved and opens again unchanged');

  const listed = await fetch(`${SUPABASE_URL}/storage/v1/object/list/client-files`, { method: 'POST', headers: { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: client.id }) });
  const [stored] = await listed.json();
  assert.ok(stored?.name, 'the file is not in the Supabase bucket');
  assert.ok(!stored.name.includes('Sale'), 'the stored name gives the file name away');
  for (const route of ['object/public', 'object/authenticated', 'object']) {
    const outside = await fetch(`${SUPABASE_URL}/storage/v1/${route}/client-files/${client.id}/${stored.name}`, { headers: { apikey: SUPABASE_PUBLIC_KEY } });
    assert.ok(!outside.ok, `anyone could open the file through ${route}`);
  }
  assert.equal((await call(`/documents/${saved.data.id}/download`)).status, 401);
  passed('nobody outside can open that file, even with its address');

  // Supabase's web API, asked with the key that ships in public apps, for every table the practice has.
  const tables = await db.$queryRaw`select c.relname as name, c.relrowsecurity as locked from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'`;
  assert.ok(tables.length > 15);
  assert.deepEqual(tables.filter(({ locked }) => !locked).map(({ name }) => name), [], 'tables without row level security');
  for (const { name } of tables) {
    const answer = await fetch(`${SUPABASE_URL}/rest/v1/${name}?limit=1`, { headers: { apikey: SUPABASE_PUBLIC_KEY } });
    assert.ok([401, 403, 404].includes(answer.status), `${name} answered ${answer.status} to the public key`);
  }
  passed(`all ${tables.length} tables refuse the public key`);

  const booking = (await call('/appointments', { token: desk, method: 'POST', body: { clientId: client.id, description: 'Made-up consultation for a test', preferredDate: '2050-03-15', preferredTime: '10:00' } })).data;
  const note = await call(`/appointments/${booking.id}/notes`, { token: lawyer, method: 'POST', body: { content: 'PRIVATE-NOTE' } });
  assert.equal(note.status, 201, 'the lawyer could not add a note');
  const seenBy = async (token, path) => JSON.stringify((await call(path, { token })).data);
  assert.ok((await seenBy(lawyer, `/appointments/${booking.id}`)).includes('PRIVATE-NOTE'));
  for (const path of [`/appointments/${booking.id}`, '/appointments?limit=100', `/clients/${client.id}`]) {
    assert.ok(!(await seenBy(desk, path)).includes('PRIVATE-NOTE'), `the front desk can read notes at ${path}`);
  }
  passed("the lawyer reads the private notes and the front desk doesn't");

  assert.equal((await call('/automations/switches', { token: desk })).status, 403);
  assert.equal((await call('/automations/switches/client-reminders', { token: admin, method: 'PUT', body: { enabled: false } })).status, 200);
  assert.equal((await call('/push-devices', { token: desk, method: 'POST', body: { token: 'made-up-phone-token-for-a-test' } })).data.pushReady, false);
  await stop();
  await start();
  const switches = (await call('/automations/switches', { token: await signIn('lawyer') })).data;
  assert.deepEqual(switches.filter(({ enabled }) => !enabled).map(({ id }) => id), ['client-reminders']);
  passed('a switched-off automation stays off after a restart');

  const run = (secret) => call('/scheduler/run', { method: 'POST', headers: { 'x-scheduler-secret': secret } });
  assert.equal((await run('wrong')).status, 401);
  assert.equal((await run(SCHEDULER_SECRET)).status, 200);
  passed('starting the reminders needs the secret');

  // The scheduled command itself, run now instead of at the next quarter of an hour.
  const [{ command }] = await db.$queryRaw`select command from cron.job where jobname = 'send-due-reminders'`;
  const [{ request }] = await db.$queryRawUnsafe(command.replace(/\)\s*;\s*$/, ')::text as request'));
  let answer;
  for (let tries = 0; tries < 20 && !answer; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    [answer] = await db.$queryRaw`select status_code, error_msg from net._http_response where id = ${BigInt(request)}`;
  }
  assert.equal(answer?.status_code, 200, answer?.error_msg ?? 'the scheduler got no answer');
  passed("Supabase's own scheduler reaches the server");
} finally {
  await db.$disconnect();
  if (server) await stop();
}
