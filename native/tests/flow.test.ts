import { readFileSync } from 'fs';
import { join } from 'path';
import { actionsFor, can, TRANSITIONS } from '../src/lib/flow';
import { PRACTICE_AREAS } from '../src/lib/practice';

const repo = (path: string) => readFileSync(join(__dirname, '../..', path), 'utf8');

it('allows exactly the moves the server allows', () => {
  const source = repo('backend/src/modules/appointments/appointments.service.ts');
  const block = source.slice(source.indexOf('validTransitions'), source.indexOf('async findAll'));
  const server = Object.fromEntries(
    [...block.matchAll(/^\s+([A-Z_]+): \[([\s\S]*?)\]/gm)].map(([, from, to]) => [from, [...to.matchAll(/AppointmentStatus\.([A-Z_]+)/g)].map((m) => m[1])]),
  );
  expect(TRANSITIONS).toEqual(server);
});

it('offers the same practice areas as the website', () => {
  const page = repo('frontend/src/app/(public)/book/page.tsx');
  for (const area of PRACTICE_AREAS) expect(page).toContain(`'${area}'`);
});

it('asks before the steps that turn a client away', () => {
  const asks = actionsFor('PENDING_LAWYER_CONFIRMATION').filter((a) => a.asks).map((a) => a.status);
  expect(asks).toEqual(['REJECTED', 'CANCELLED']);
  expect(actionsFor('ARCHIVED')).toEqual([]);
});

it('keeps each role to its own pages', () => {
  expect(can('RECEPTIONIST', 'notes')).toBe(false);
  expect(can('LAWYER', 'recordPayments')).toBe(false);
  expect(can('CLIENT', 'insights')).toBe(false);
  expect(can('ADMIN', 'team')).toBe(true);
});
