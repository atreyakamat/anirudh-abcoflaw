'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fieldClass, primaryButton, quietButton } from '@/components/enquiries/shared';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { useExtras } from '@/lib/extras';
import { dayLabel, officeDay, officeMoment, officeTime, personName, requestError, type Named } from '@/lib/office';

interface AttendanceDay {
  id: string;
  day: string;
  inAt: string;
  outAt: string | null;
  correction: string | null;
  user?: Named;
}

const hours = ({ inAt, outAt }: AttendanceDay) => {
  if (!outAt) return 'No check-out';
  const minutes = Math.round((Date.parse(outAt) - Date.parse(inAt)) / 60_000);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

export default function AttendancePage() {
  const { user } = useAuth();
  const queries = useQueryClient();
  const { data: extras } = useExtras();
  const on = Boolean(extras?.attendance);
  const [month, setMonth] = useState(officeDay().slice(0, 7));
  const [fixing, setFixing] = useState<AttendanceDay | null>(null);
  const today = useQuery<AttendanceDay | null>({ queryKey: ['attendance', 'today'], queryFn: async () => (await api.attendance.today()).data.data.day, enabled: on });
  const rows = useQuery<AttendanceDay[]>({ queryKey: ['attendance', month], queryFn: async () => (await api.attendance.month(month)).data.data, enabled: on });
  const act = useMutation({ mutationFn: (send: () => Promise<unknown>) => send(), onSuccess: () => queries.invalidateQueries({ queryKey: ['attendance'] }) });

  if (extras && !on) return <p className="py-12 text-center text-muted-foreground">Attendance is switched off. The lawyer or the admin can add it under Automations.</p>;
  const isManager = user?.role === 'ADMIN' || user?.role === 'LAWYER';

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Attendance</h1>
      {act.isError && !fixing ? <p role="alert" className="text-sm text-destructive">{requestError(act.error)}</p> : null}
      {today.isSuccess ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="font-semibold">{!today.data ? 'You have not checked in today' : today.data.outAt ? `You worked ${hours(today.data)} today` : `You checked in at ${officeTime(today.data.inAt)}`}</p>
            <p className="text-sm text-muted-foreground">Only the time is kept, never where you are.</p>
          </div>
          {!today.data ? <button type="button" disabled={act.isPending} onClick={() => act.mutate(() => api.attendance.checkIn())} className={primaryButton}>Check in</button> : !today.data.outAt ? <button type="button" disabled={act.isPending} onClick={() => act.mutate(() => api.attendance.checkOut())} className={primaryButton}>Check out</button> : null}
        </Card>
      ) : null}
      <label className="block max-w-48 text-sm font-medium">Month<input type="month" value={month} max={officeDay().slice(0, 7)} onChange={(event) => event.target.value && setMonth(event.target.value)} className={fieldClass} /></label>
      {rows.isError ? <p role="alert" className="text-sm text-destructive">{requestError(rows.error)}</p> : rows.data?.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nothing recorded this month.</p> : null}
      {rows.data?.length ? (
        <ul aria-label="Recorded days" className="divide-y rounded-xl border bg-card">
          {rows.data.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="font-medium">{dayLabel(row.day)}{isManager ? ` · ${personName(row.user)}` : ''}</p>
                <p className="text-sm text-muted-foreground">{officeTime(row.inAt)} to {row.outAt ? officeTime(row.outAt) : '--:--'} · {hours(row)}</p>
                {row.correction ? <p className="text-xs text-muted-foreground">Changed: {row.correction}</p> : null}
              </div>
              {isManager ? <button type="button" onClick={() => { act.reset(); setFixing(row); }} className={quietButton}>Correct</button> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {fixing ? (
        <Dialog open onOpenChange={() => setFixing(null)}>
          <DialogContent onClose={() => setFixing(null)}>
            <DialogHeader><DialogTitle>{personName(fixing.user)}, {dayLabel(fixing.day)}</DialogTitle></DialogHeader>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const end = String(data.get('outAt'));
                act.mutate(() => api.attendance.correct(fixing.id, { inAt: officeMoment(fixing.day, String(data.get('inAt'))), outAt: end ? officeMoment(fixing.day, end) : null, reason: String(data.get('reason')).trim() }), { onSuccess: () => setFixing(null) });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-medium">Started<input name="inAt" type="time" required defaultValue={officeTime(fixing.inAt)} className={fieldClass} /></label>
                <label className="text-sm font-medium">Finished<input name="outAt" type="time" defaultValue={fixing.outAt ? officeTime(fixing.outAt) : ''} className={fieldClass} /></label>
              </div>
              <label className="block text-sm font-medium">Why it is changed<input name="reason" required minLength={3} maxLength={300} className={fieldClass} /></label>
              {act.isError ? <p role="alert" className="text-sm text-destructive">{requestError(act.error)}</p> : null}
              <DialogFooter className="gap-2 pt-2">
                <button type="button" onClick={() => setFixing(null)} className={quietButton}>Cancel</button>
                <button type="submit" disabled={act.isPending} className={primaryButton}>Save the change</button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
