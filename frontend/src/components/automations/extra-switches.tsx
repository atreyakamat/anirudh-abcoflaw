'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { useExtras, type Extras } from '@/lib/extras';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';

const EXTRAS: { id: keyof Extras; title: string; text: string }[] = [
  { id: 'tasks', title: 'Staff tasks', text: 'Give each other work with a due day, and see what is late.' },
  { id: 'attendance', title: 'Attendance', text: 'Staff check in and out. It keeps the times only, not where anyone is.' },
];

export function ExtraSwitches() {
  const queries = useQueryClient();
  const { data } = useExtras();
  const change = useMutation({
    mutationFn: ({ id, enabled }: { id: keyof Extras; enabled: boolean }) => api.extras.set(id, enabled),
    onSettled: () => queries.invalidateQueries({ queryKey: ['extras'] }),
  });
  if (!data) return null;
  return (
    <section aria-labelledby="extras-title" className="space-y-3">
      <div>
        <h2 id="extras-title" className="text-lg font-semibold">Extras</h2>
        <p className="mt-1 text-sm text-muted-foreground">Parts to add when the practice wants them. Switching one off hides it and keeps its records.</p>
      </div>
      {change.isError ? <p role="alert" className="text-sm text-destructive">That change was not saved. Please try again.</p> : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {EXTRAS.map(({ id, title, text }) => {
          const saving = change.isPending && change.variables.id === id;
          return (
            <Card key={id} className="flex items-start justify-between gap-4 p-5">
              <div className="space-y-1.5">
                <h3 id={`extra-${id}`} className="font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
              <Switch checked={saving ? change.variables.enabled : data[id]} labelledBy={`extra-${id}`} disabled={saving} onChange={(enabled) => change.mutate({ id, enabled })} />
            </Card>
          );
        })}
      </div>
    </section>
  );
}
