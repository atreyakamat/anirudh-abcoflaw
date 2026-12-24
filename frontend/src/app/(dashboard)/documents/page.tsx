'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDate } from '@/lib/utils';
import type { Document } from '@/types';

const size = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default function DocumentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const canDelete = user?.role === 'ADMIN' || user?.role === 'RECEPTIONIST';

  const { data, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => (await api.documents.list()).data.data as Document[],
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => api.documents.remove(id),
    onSuccess: () => { toast.success('Document removed'); queryClient.invalidateQueries({ queryKey: ['documents'] }); },
    onError: () => toast.error('Could not remove the document'),
  });

  const documents = useMemo(
    () => (data ?? []).filter((d) => d.originalName.toLowerCase().includes(search.trim().toLowerCase())),
    [data, search],
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Documents</h1>
        <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">Every file clients and staff have uploaded. Upload to a specific matter from its appointment page.</p>
      </div>
      <label className="block">
        <span className="sr-only">Search documents</span>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by file name…" className="min-h-11 w-full rounded-lg border bg-background px-4 text-sm md:max-w-md" />
      </label>

      {!isLoading && documents.length === 0 ? (
        <EmptyState icon={FileText} title="No documents" description={search ? 'Nothing matches that search.' : 'Files uploaded through bookings or matters will appear here.'} />
      ) : (
        <ul className="space-y-3" aria-label="Documents">
          {isLoading ? [...Array(4)].map((_, i) => <li key={i} className="h-20 animate-pulse rounded-xl bg-muted/60" />) :
          documents.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs">
              <FileText className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{doc.originalName}</p>
                <p className="text-xs text-muted-foreground">
                  {doc.documentType} · {size(doc.fileSize)} · {formatDate(doc.uploadedAt)}
                  {doc.clientId && <> · <Link href={`/clients/${doc.clientId}`} className="text-primary hover:underline">client</Link></>}
                  {doc.appointmentId && <> · <Link href={`/appointments/${doc.appointmentId}`} className="text-primary hover:underline">appointment</Link></>}
                </p>
              </div>
              <a href={api.documents.downloadUrl(doc.id)} aria-label={`Download ${doc.originalName}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-accent"><Download className="h-4 w-4" /></a>
              {canDelete && (
                <button type="button" aria-label={`Delete ${doc.originalName}`} disabled={removeMutation.isPending} onClick={() => window.confirm(`Delete “${doc.originalName}”?`) && removeMutation.mutate(doc.id)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
