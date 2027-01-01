'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Mail, Phone } from 'lucide-react';
import { EnquiryBadge, fieldClass, primaryButton, quietButton, SOURCES, STATUSES, type EnquiryRecord } from '@/components/enquiries/shared';
import { Card } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { momentLabel, personName, requestError, type Named } from '@/lib/office';
import { cn } from '@/lib/utils';

export default function EnquiryPage() {
  const { id } = useParams<{ id: string }>();
  const queries = useQueryClient();
  const [note, setNote] = useState('');
  const enquiry = useQuery<EnquiryRecord>({ queryKey: ['enquiries', id], queryFn: async () => (await api.enquiries.get(id)).data.data });
  const team = useQuery<Named[]>({ queryKey: ['enquiries', 'team'], queryFn: async () => (await api.enquiries.team()).data.data });
  const act = useMutation({ mutationFn: (send: () => Promise<unknown>) => send(), onSuccess: () => queries.invalidateQueries({ queryKey: ['enquiries'] }) });
  const change = (data: Record<string, unknown>) => act.mutate(() => api.enquiries.update(id, data));

  if (enquiry.isPending) return <p className="text-sm text-muted-foreground">Loading</p>;
  if (enquiry.isError) return <p role="alert" className="text-sm text-destructive">{requestError(enquiry.error)}</p>;
  const item = enquiry.data;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/enquiries" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Enquiries</Link>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{item.name}</h1>
          <p className="text-sm text-muted-foreground">{SOURCES[item.source]}, {momentLabel(item.createdAt)}</p>
        </div>
        <EnquiryBadge status={item.status} />
      </div>
      {act.isError ? <p role="alert" className="text-sm text-destructive">{requestError(act.error)}</p> : null}

      <div className="grid gap-6 md:grid-cols-[1fr_18rem]">
        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <p className="whitespace-pre-wrap">{item.message}</p>
            <div className="flex flex-wrap gap-2">
              {item.phone ? <a href={`tel:${item.phone}`} className={quietButton}><Phone className="h-4 w-4" aria-hidden="true" /> {item.phone}</a> : null}
              {item.email ? <a href={`mailto:${item.email}`} className={cn(quietButton, 'break-all')}><Mail className="h-4 w-4 shrink-0" aria-hidden="true" /> {item.email}</a> : null}
            </div>
          </Card>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">What was done</h2>
            <ol className="space-y-3">
              {item.activity.map((entry) => (
                <li key={entry.id} className="border-l-2 pl-4">
                  <p className="whitespace-pre-wrap text-sm">{entry.text}</p>
                  <p className="text-xs text-muted-foreground">{[personName(entry.user), momentLabel(entry.createdAt)].filter(Boolean).join(', ')}</p>
                </li>
              ))}
            </ol>
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); act.mutate(() => api.enquiries.addActivity(id, note.trim()), { onSuccess: () => setNote('') }); }}>
              <label className="block text-sm font-medium">Write what you did<textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={2000} className={cn(fieldClass, 'py-2')} /></label>
              <button type="submit" disabled={!note.trim() || act.isPending} className={primaryButton}>Add</button>
            </form>
          </section>
        </div>

        <Card className="h-fit space-y-4 p-5">
          <label className="block text-sm font-medium">Status
            <select value={item.status} disabled={act.isPending} onChange={(event) => change({ status: event.target.value })} className={fieldClass}>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          <label className="block text-sm font-medium">Follow up on
            <input type="date" value={item.followUpOn?.slice(0, 10) ?? ''} disabled={act.isPending} onChange={(event) => change({ followUpOn: event.target.value || null })} className={fieldClass} />
          </label>
          <label className="block text-sm font-medium">Who looks after it
            <select value={item.assignedTo?.id ?? ''} disabled={act.isPending} onChange={(event) => change({ assignedToId: event.target.value || null })} className={fieldClass}>
              <option value="">Nobody yet</option>
              {team.data?.map((person) => <option key={person.id} value={person.id}>{personName(person)}</option>)}
            </select>
          </label>
          {item.client ? <Link href={`/clients/${item.client.id}`} className={cn(quietButton, 'w-full')}>Open the client record</Link> : <button type="button" disabled={act.isPending} onClick={() => act.mutate(() => api.enquiries.toClient(id))} className={cn(quietButton, 'w-full')}>Make a client record</button>}
        </Card>
      </div>
    </div>
  );
}
