'use client';

import { useDeferredValue, useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { EnquiryBadge, fieldClass, primaryButton, quietButton, SOURCES, STATUSES, type Enquiry, type EnquiryStatus } from '@/components/enquiries/shared';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api/client';
import { dayLabel, momentLabel, personName, requestError } from '@/lib/office';
import { cn } from '@/lib/utils';
import type { PaginatedResult } from '@/types';

const FILTERS: [string, string][] = [['', 'All'], ...Object.entries(STATUSES)];

function NewEnquiry({ close }: { close: () => void }) {
  const queries = useQueryClient();
  const add = useMutation({
    mutationFn: (form: FormData) => {
      const text = (key: string) => String(form.get(key) ?? '').trim();
      return api.enquiries.create({ name: text('name'), message: text('message'), source: text('source'), phone: text('phone') || undefined, email: text('email') || undefined });
    },
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ['enquiries'] });
      close();
    },
  });
  return (
    <Dialog open onOpenChange={close}>
      <DialogContent onClose={close}>
        <DialogHeader><DialogTitle>Add an enquiry</DialogTitle></DialogHeader>
        <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); add.mutate(new FormData(event.currentTarget)); }}>
          <label className="block text-sm font-medium">How they reached you
            <select name="source" defaultValue="PHONE" className={fieldClass}>{Object.entries(SOURCES).filter(([value]) => value !== 'WEBSITE').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          <label className="block text-sm font-medium">Name<input name="name" required maxLength={120} className={fieldClass} /></label>
          <label className="block text-sm font-medium">Phone<input name="phone" type="tel" maxLength={30} className={fieldClass} /></label>
          <label className="block text-sm font-medium">Email<input name="email" type="email" className={fieldClass} /></label>
          <label className="block text-sm font-medium">What they need<textarea name="message" required maxLength={4000} rows={4} className={cn(fieldClass, 'py-2')} /></label>
          {add.isError ? <p role="alert" className="text-sm text-destructive">{requestError(add.error)}</p> : null}
          <DialogFooter className="gap-2 pt-2">
            <button type="button" onClick={close} className={quietButton}>Cancel</button>
            <button type="submit" disabled={add.isPending} className={primaryButton}>Save the enquiry</button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function EnquiriesPage() {
  const [status, setStatus] = useState('');
  const [typed, setTyped] = useState('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const search = useDeferredValue(typed.trim());
  const { data, isPending, isError } = useQuery<PaginatedResult<Enquiry>>({
    queryKey: ['enquiries', 'list', status, search, page],
    queryFn: async () => (await api.enquiries.list({ status: status || undefined, search: search || undefined, page, limit: 20 })).data.data,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Enquiries</h1>
          <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">Everyone who asked for help, from their first message until they book.</p>
        </div>
        <button type="button" onClick={() => setAdding(true)} className={primaryButton}><Plus className="h-4 w-4" aria-hidden="true" /> Add</button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input aria-label="Search enquiries" placeholder="Name, phone, email or words" value={typed} onChange={(event) => { setTyped(event.target.value); setPage(1); }} className={cn(fieldClass, 'mt-0 sm:max-w-xs')} />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={status === value} onClick={() => { setStatus(value as EnquiryStatus); setPage(1); }} className={cn('min-h-11 rounded-full border px-4 text-sm font-medium', status === value ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent')}>{label}</button>
          ))}
        </div>
      </div>

      {isPending ? <p className="text-sm text-muted-foreground">Loading</p> : isError ? <p role="alert" className="text-sm text-destructive">The enquiries could not be loaded. Refresh the page to try again.</p> : data.items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No enquiries here. Messages from the website arrive by themselves, and you can add calls and walk-ins.</p>
      ) : (
        <ul aria-label="Enquiries" className="divide-y rounded-xl border bg-card">
          {data.items.map((enquiry) => (
            <li key={enquiry.id}>
              <Link href={`/enquiries/${enquiry.id}`} className="flex items-start justify-between gap-4 p-4 hover:bg-accent/50">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold">{enquiry.name}</p>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{enquiry.message}</p>
                  <p className="text-xs text-muted-foreground">{[SOURCES[enquiry.source], momentLabel(enquiry.createdAt), enquiry.followUpOn && `follow up ${dayLabel(enquiry.followUpOn)}`, personName(enquiry.assignedTo)].filter(Boolean).join(' · ')}</p>
                </div>
                <EnquiryBadge status={enquiry.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && data.totalPages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-center gap-4 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={quietButton}>Newer</button>
          <span>{page} of {data.totalPages}</span>
          <button type="button" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} className={quietButton}>Older</button>
        </nav>
      ) : null}
      {adding ? <NewEnquiry close={() => setAdding(false)} /> : null}
    </div>
  );
}
