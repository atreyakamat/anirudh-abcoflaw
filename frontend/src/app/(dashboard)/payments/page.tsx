'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { formatDate, formatCurrency, getPaymentMethodLabel } from '@/lib/utils';
import type { Payment, PaginatedResult } from '@/types';
import Link from 'next/link';
import { Plus } from 'lucide-react';

export default function PaymentsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: async () => { const res = await api.payments.list({ limit: 50, sortBy: 'createdAt', sortOrder: 'desc' }); return res.data.data as PaginatedResult<Payment>; },
  });

  const statusStyle = (status: string) =>
    status === 'PAID' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
    : status === 'PENDING' ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
    : status === 'PARTIAL' ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300'
    : 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
          <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">Track and manage client payments and financial records.</p>
        </div>
        <Link href="/payments/new" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary/90">
          <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Record Payment</span><span className="sm:hidden">Record</span>
        </Link>
      </div>

      {!isLoading && data?.items?.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card/50 p-8 text-center text-sm text-muted-foreground">No payments recorded yet.</div>
      ) : (
        <>
          <ul className="space-y-3 md:hidden" aria-label="Payments">
            {isLoading ? [...Array(4)].map((_, i) => <li key={i} className="h-20 rounded-xl bg-muted/60 animate-pulse" />) :
            data?.items?.map((pay) => (
              <li key={pay.id} className="rounded-xl border bg-card p-4 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{pay.client?.firstName} {pay.client?.lastName}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{getPaymentMethodLabel(pay.method)}{pay.paidAt ? ` · ${formatDate(pay.paidAt)}` : ''}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold">{formatCurrency(pay.amount)}</p>
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusStyle(pay.status)}`}>{pay.status}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block overflow-hidden rounded-xl border bg-card shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3 font-medium">Client</th>
                  <th className="p-3 font-medium">Amount</th>
                  <th className="p-3 font-medium">Method</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Date</th>
                  <th className="p-3 font-medium">Reference</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? [...Array(5)].map((_, i) => (
                  <tr key={i}><td colSpan={6} className="p-3"><div className="h-4 animate-pulse rounded bg-muted/60" /></td></tr>
                )) : data?.items?.map((pay) => (
                  <tr key={pay.id} className="border-t transition-colors hover:bg-muted/50">
                    <td className="p-3 font-medium">{pay.client?.firstName} {pay.client?.lastName}</td>
                    <td className="p-3 font-bold">{formatCurrency(pay.amount)}</td>
                    <td className="p-3 text-muted-foreground">{getPaymentMethodLabel(pay.method)}</td>
                    <td className="p-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${statusStyle(pay.status)}`}>{pay.status}</span></td>
                    <td className="p-3 text-muted-foreground">{pay.paidAt ? formatDate(pay.paidAt) : '-'}</td>
                    <td className="p-3 font-mono text-xs text-muted-foreground">{pay.referenceNumber || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
