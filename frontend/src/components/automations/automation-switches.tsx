'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';

interface AutomationSwitch {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  missing: string | null;
  sentCount: number;
  failedCount: number;
  lastSentAt: string | null;
  lastError: string | null;
}

const KEY = ['automations', 'switches'];

function record({ sentCount, failedCount, lastSentAt }: AutomationSwitch) {
  if (sentCount + failedCount === 0) return 'Nothing sent yet';
  const last = lastSentAt ? `, last on ${new Date(lastSentAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : '';
  return `${sentCount} sent${last}${failedCount ? `, ${failedCount} not delivered` : ''}`;
}

export function AutomationSwitches() {
  const queries = useQueryClient();
  const { data, isPending, isError } = useQuery<AutomationSwitch[]>({
    queryKey: KEY,
    queryFn: async () => (await api.automations.switches()).data.data,
  });
  const change = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.automations.setSwitch(id, enabled),
    onSettled: () => queries.invalidateQueries({ queryKey: KEY }),
  });

  if (isPending) return <p className="text-sm text-muted-foreground">Loading</p>;
  if (isError) return <p role="alert" className="text-sm text-destructive">The switches could not be loaded. Refresh the page to try again.</p>;

  return (
    <section aria-label="Automation switches" className="space-y-3">
      {change.isError ? <p role="alert" className="text-sm text-destructive">That change was not saved. Please try again.</p> : null}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {data.map((item) => {
          const saving = change.isPending && change.variables.id === item.id;
          const on = saving ? change.variables.enabled : item.enabled;
          return (
            <Card key={item.id} className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <h3 id={`switch-${item.id}`} className="font-semibold">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
                {item.missing ? <p className="text-sm text-amber-700 dark:text-amber-400">{item.missing}.</p> : null}
                <p className="text-xs text-muted-foreground">{record(item)}</p>
              </div>
              <Switch checked={on} labelledBy={`switch-${item.id}`} disabled={saving} onChange={(enabled) => change.mutate({ id: item.id, enabled })} />
            </Card>
          );
        })}
      </div>
    </section>
  );
}
