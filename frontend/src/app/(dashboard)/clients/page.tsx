'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Users } from 'lucide-react';
import { ClientFormDialog } from '@/components/clients/client-form-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import type { Client, PaginatedResult } from '@/types';

export default function ClientsPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['clients', search, page],
    queryFn: async () => {
      const res = await api.clients.list({ search, page, limit: 20, sortBy: 'createdAt', sortOrder: 'desc' });
      return res.data.data as PaginatedResult<Client>;
    },
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
          <p className="text-sm text-muted-foreground mt-0.5 hidden sm:block">Manage client records, history, and consultation accounts</p>
        </div>
        <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add<span className="hidden sm:inline"> client</span>
        </button>
      </div>
      <ClientFormDialog open={adding} onClose={() => setAdding(false)} />

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search clients by name, email, or phone..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full min-h-11 pl-10 pr-4 py-2 text-sm border rounded-lg bg-background"
        />
      </div>

      {data?.items?.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Clients Found"
          description="There are no client records matching your query."
          actionLabel="Add client"
          onActionClick={() => setAdding(true)}
        />
      ) : (
        <>
        <ul className="space-y-3 md:hidden" aria-label="Clients">
          {isLoading ? [...Array(4)].map((_, i) => <li key={i} className="h-20 rounded-xl bg-muted/60 animate-pulse" />) :
          data?.items?.map((client) => (
            <li key={client.id}>
              <Link href={`/clients/${client.id}`} className="flex min-h-16 items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-xs active:bg-accent">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{client.firstName} {client.lastName}</p>
                  <p className="truncate text-sm text-muted-foreground">{client.phone || client.email}</p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">{client._count?.appointments || 0} bookings</span>
              </Link>
              {client.phone && (
                <a href={`tel:${client.phone}`} className="sr-only focus:not-sr-only focus:block focus:px-4 focus:py-2 focus:text-sm">Call {client.firstName}</a>
              )}
            </li>
          ))}
        </ul>
        <div className="hidden md:block border rounded-xl overflow-hidden bg-card shadow-xs">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="text-left p-3 font-medium">Name</th>
                <th className="text-left p-3 font-medium">Email</th>
                <th className="text-left p-3 font-medium hidden md:table-cell">Phone</th>
                <th className="text-left p-3 font-medium hidden md:table-cell">Appointments</th>
                <th className="text-left p-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? [...Array(5)].map((_, i) => (
                <tr key={i}><td colSpan={5} className="p-3"><div className="h-4 bg-muted/60 rounded animate-pulse" /></td></tr>
              )) : data?.items?.map((client) => (
                <tr key={client.id} className="border-t hover:bg-muted/50 transition-colors">
                  <td className="p-3 font-medium">{client.firstName} {client.lastName}</td>
                  <td className="p-3 text-muted-foreground">{client.email}</td>
                  <td className="p-3 text-muted-foreground hidden md:table-cell">{client.phone}</td>
                  <td className="p-3 hidden md:table-cell">{client._count?.appointments || 0}</td>
                  <td className="p-3">
                    <Link href={`/clients/${client.id}`} className="px-2.5 py-1 text-xs border rounded hover:bg-accent font-medium">
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Page {page} of {data.totalPages}</p>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={!data.hasPreviousPage} className="min-h-11 px-4 text-sm border rounded-lg disabled:opacity-50 font-medium">Previous</button>
            <button onClick={() => setPage((p) => p + 1)} disabled={!data.hasNextPage} className="min-h-11 px-4 text-sm border rounded-lg disabled:opacity-50 font-medium">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
