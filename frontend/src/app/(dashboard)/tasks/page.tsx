'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { fieldClass, primaryButton } from '@/components/enquiries/shared';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { useExtras } from '@/lib/extras';
import { dayLabel, officeDay, personName, requestError, type Named } from '@/lib/office';
import { cn } from '@/lib/utils';

interface StaffTask {
  id: string;
  title: string;
  details: string | null;
  dueOn: string | null;
  doneAt: string | null;
  assignedTo: Named;
  createdBy: Named | null;
}

const VIEWS = { mine: 'Mine', all: 'Everyone', done: 'Done' } as const;

export default function TasksPage() {
  const { user } = useAuth();
  const queries = useQueryClient();
  const { data: extras } = useExtras();
  const on = Boolean(extras?.tasks);
  const [view, setView] = useState<keyof typeof VIEWS>('mine');
  const tasks = useQuery<StaffTask[]>({ queryKey: ['staff-tasks', view], queryFn: async () => (await api.staffTasks.list({ whose: view === 'mine' ? 'mine' : 'all', state: view === 'done' ? 'done' : 'open' })).data.data, enabled: on });
  const team = useQuery<Named[]>({ queryKey: ['enquiries', 'team'], queryFn: async () => (await api.enquiries.team()).data.data, enabled: on });
  const act = useMutation({ mutationFn: (send: () => Promise<unknown>) => send(), onSuccess: () => queries.invalidateQueries({ queryKey: ['staff-tasks'] }) });

  if (extras && !on) return <p className="py-12 text-center text-muted-foreground">Tasks are switched off. The lawyer or the admin can add them under Automations.</p>;
  const isManager = user?.role === 'ADMIN' || user?.role === 'LAWYER';

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
      <Card className="p-5">
        <form
          className="grid gap-3 md:grid-cols-[1fr_11rem_13rem_auto] md:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            act.mutate(() => api.staffTasks.create({ title: String(data.get('title')).trim(), dueOn: String(data.get('dueOn')) || undefined, assignedToId: String(data.get('who')) }), { onSuccess: () => form.reset() });
          }}
        >
          <label className="text-sm font-medium">What needs doing<input name="title" required maxLength={200} className={fieldClass} /></label>
          <label className="text-sm font-medium">Due<input name="dueOn" type="date" min={officeDay()} className={fieldClass} /></label>
          <label className="text-sm font-medium">Who does it<select key={team.data?.length} name="who" defaultValue={user?.id} className={fieldClass}>{team.data?.map((person) => <option key={person.id} value={person.id}>{personName(person)}</option>)}</select></label>
          <button type="submit" disabled={act.isPending || !team.data} className={primaryButton}>Add</button>
        </form>
      </Card>
      {act.isError ? <p role="alert" className="text-sm text-destructive">{requestError(act.error)}</p> : null}
      <div className="flex gap-2">
        {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((value) => <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)} className={cn('min-h-11 rounded-full border px-4 text-sm font-medium', view === value ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent')}>{VIEWS[value]}</button>)}
      </div>
      {tasks.isError ? <p role="alert" className="text-sm text-destructive">{requestError(tasks.error)}</p> : tasks.data?.length === 0 ? <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{view === 'done' ? 'Nothing done yet.' : 'No open tasks.'}</p> : null}
      {tasks.data?.length ? (
        <ul aria-label="Tasks" className="divide-y rounded-xl border bg-card">
          {tasks.data.map((task) => {
            const late = !task.doneAt && task.dueOn && task.dueOn.slice(0, 10) < officeDay();
            const mayChange = isManager || task.assignedTo.id === user?.id || task.createdBy?.id === user?.id;
            return (
              <li key={task.id} className="flex items-center gap-3 p-4">
                <input id={`task-${task.id}`} type="checkbox" checked={Boolean(task.doneAt)} disabled={act.isPending || !mayChange} onChange={(event) => { const done = event.target.checked; act.mutate(() => api.staffTasks.update(task.id, { done })); }} className="h-5 w-5 shrink-0 accent-green-600" />
                <label htmlFor={`task-${task.id}`} className="min-w-0 flex-1">
                  <span className={cn('block font-medium', task.doneAt && 'text-muted-foreground line-through')}>{task.title}</span>
                  {task.details ? <span className="block text-sm text-muted-foreground">{task.details}</span> : null}
                  <span className={cn('block text-xs', late ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{[personName(task.assignedTo), task.dueOn && `${late ? 'late, was due' : 'due'} ${dayLabel(task.dueOn)}`].filter(Boolean).join(' · ')}</span>
                </label>
                {isManager || task.createdBy?.id === user?.id ? <button type="button" aria-label={`Delete ${task.title}`} disabled={act.isPending} onClick={() => { if (window.confirm('Delete this task? It cannot be brought back.')) act.mutate(() => api.staffTasks.remove(task.id)); }} className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-destructive"><Trash2 className="h-4 w-4" aria-hidden="true" /></button> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
