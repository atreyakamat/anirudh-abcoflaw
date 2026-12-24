'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, Download, FileText, Mail, MessageCircle, Phone, Upload, User } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { actionsFor, TONE_CLASS, type FlowAction } from '@/lib/appointment-flow';
import { cn, formatCurrency, formatDate, formatDateTime, formatTime, getStatusColor, getStatusLabel } from '@/lib/utils';
import { useAuth } from '@/lib/auth/auth-context';
import { StatusActionDialog } from '@/components/appointments/status-action-dialog';
import { RescheduleDialog } from '@/components/appointments/reschedule-dialog';
import type { Appointment } from '@/types';

const errorMessage = (error: any) => error?.response?.data?.message ?? error?.message ?? 'Something went wrong';
const whatsappLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

export default function AppointmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingAction, setPendingAction] = useState<FlowAction | null>(null);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [note, setNote] = useState('');

  const { data: apt, isLoading, isError } = useQuery({
    queryKey: ['appointment', id],
    queryFn: async () => (await api.appointments.get(id)).data.data as Appointment,
    enabled: !!id,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['appointment', id] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
  };

  const statusMutation = useMutation({
    mutationFn: ({ status, reason }: { status: string; reason?: string }) => api.appointments.updateStatus(id, { status, reason }),
    onSuccess: (_, vars) => { toast.success(`Marked as ${getStatusLabel(vars.status)}`); setPendingAction(null); refresh(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const rescheduleMutation = useMutation({
    mutationFn: async ({ date, time }: { date: string; time: string }) => {
      await api.appointments.update(id, { preferredDate: date, preferredTime: time });
      if (apt && actionsFor(apt.status).some((a) => a.status === 'RESCHEDULED')) {
        await api.appointments.updateStatus(id, { status: 'RESCHEDULED', reason: `Moved to ${date} ${time}` });
      }
    },
    onSuccess: () => { toast.success('Consultation rescheduled'); setRescheduleOpen(false); refresh(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const noteMutation = useMutation({
    mutationFn: () => api.appointments.addNote(id, note.trim()),
    onSuccess: () => { setNote(''); toast.success('Note added'); refresh(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => api.documents.upload(file, { clientId: apt?.clientId, appointmentId: id }),
    onSuccess: () => { toast.success('Document uploaded'); refresh(); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (isLoading) return <div className="space-y-4 animate-pulse"><div className="h-8 w-1/2 rounded bg-muted" /><div className="h-40 rounded-xl bg-muted" /><div className="h-40 rounded-xl bg-muted" /></div>;
  if (isError || !apt) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground">This appointment could not be found.</p>
        <Link href="/appointments" className="mt-4 inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium hover:bg-accent">Back to appointments</Link>
      </div>
    );
  }

  const client = apt.client;
  const actions = actionsFor(apt.status).filter((a) => a.status !== 'RESCHEDULED');
  const canReschedule = ['CONFIRMED', 'RESCHEDULED', 'PENDING_REVIEW', 'PENDING_LAWYER_CONFIRMATION', 'UPCOMING'].includes(apt.status);
  const canNote = user?.role === 'ADMIN' || user?.role === 'LAWYER';
  const history = [...(apt.history ?? [])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

  const submitAction = (action: FlowAction) => (action.needsReason ? setPendingAction(action) : statusMutation.mutate({ status: action.status }));

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-24 lg:pb-0">
      <div>
        <Link href="/appointments" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Appointments
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{client?.firstName} {client?.lastName}</h1>
            <p className="text-sm text-muted-foreground">Ref #{apt.referenceNumber.slice(-8).toUpperCase()} · via {getStatusLabel(apt.source)}</p>
          </div>
          <span className={cn('inline-flex rounded-full px-3 py-1 text-xs font-medium', getStatusColor(apt.status))}>{getStatusLabel(apt.status)}</span>
        </div>
      </div>

      <section aria-label="Consultation" className="rounded-xl border bg-card p-4 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <CalendarClock className="mt-0.5 h-5 w-5 text-primary" aria-hidden="true" />
            <div>
              <p className="font-semibold">{formatDate(apt.preferredDate)} · {formatTime(apt.preferredTime)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{apt.description}</p>
            </div>
          </div>
          {canReschedule && (
            <button type="button" onClick={() => setRescheduleOpen(true)} className="min-h-11 shrink-0 rounded-lg border px-3 text-sm font-medium hover:bg-accent">Reschedule</button>
          )}
        </div>
      </section>

      {client && (
        <section aria-label="Client" className="rounded-xl border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><User className="h-4 w-4" aria-hidden="true" /> Client</h2>
            <Link href={`/clients/${client.id}`} className="text-sm font-medium text-primary hover:underline">Full profile →</Link>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <a href={`tel:${client.phone}`} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-medium hover:bg-accent"><Phone className="h-4 w-4" aria-hidden="true" />Call</a>
            <a href={whatsappLink(client.phone)} target="_blank" rel="noopener noreferrer" className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-medium hover:bg-accent"><MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp</a>
            <a href={`mailto:${client.email}`} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-medium hover:bg-accent"><Mail className="h-4 w-4" aria-hidden="true" />Email</a>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{client.phone} · {client.email}</p>
        </section>
      )}

      <section aria-label="Documents" className="rounded-xl border bg-card p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4" aria-hidden="true" /> Documents</h2>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploadMutation.isPending} className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-accent disabled:opacity-60">
            <Upload className="h-4 w-4" aria-hidden="true" /> {uploadMutation.isPending ? 'Uploading…' : 'Upload'}
          </button>
          <input ref={fileInput} type="file" hidden accept=".pdf,.docx,.jpg,.jpeg,.png" onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadMutation.mutate(file); e.target.value = ''; }} />
        </div>
        {(apt.documents ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No documents attached. PDF, DOCX, JPG or PNG up to 10 MB.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {apt.documents!.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3 text-sm">
                <span className="min-w-0 truncate">{doc.originalName}</span>
                <a href={api.documents.downloadUrl(doc.id)} aria-label={`Download ${doc.originalName}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-accent"><Download className="h-4 w-4" /></a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Payments" className="rounded-xl border bg-card p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Payments</h2>
          {(user?.role === 'ADMIN' || user?.role === 'RECEPTIONIST') && (
            <Link href="/payments/new" className="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-medium hover:bg-accent">Record payment</Link>
          )}
        </div>
        {(apt.payments ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No payments recorded for this consultation.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {apt.payments!.map((p) => (
              <li key={p.id} className="flex items-center justify-between rounded-lg border bg-background p-3 text-sm">
                <span className="font-semibold">{formatCurrency(p.amount)}</span>
                <span className="text-muted-foreground">{p.method.replace('_', ' ')} · {p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Notes" className="rounded-xl border bg-card p-4 shadow-xs">
        <h2 className="text-sm font-semibold">Lawyer notes</h2>
        {(apt.notes ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No notes yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {apt.notes!.map((n) => (
              <li key={n.id} className="rounded-lg border bg-background p-3 text-sm">
                <p className="whitespace-pre-wrap">{n.content}</p>
                <p className="mt-1 text-xs text-muted-foreground">{n.user ? `${n.user.firstName} ${n.user.lastName} · ` : ''}{formatDateTime(n.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
        {canNote && (
          <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) noteMutation.mutate(); }}>
            <label htmlFor="new-note" className="sr-only">Add a note</label>
            <textarea id="new-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} placeholder="Add a private note about this consultation…" className="w-full rounded-lg border bg-background p-3 text-sm" />
            <button type="submit" disabled={!note.trim() || noteMutation.isPending} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {noteMutation.isPending ? 'Saving…' : 'Add note'}
            </button>
          </form>
        )}
      </section>

      <section aria-label="History" className="rounded-xl border bg-card p-4 shadow-xs">
        <h2 className="text-sm font-semibold">History</h2>
        <ol className="mt-3 space-y-3 border-l pl-4">
          {history.map((h) => (
            <li key={h.id} className="relative text-sm">
              <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              <p className="font-medium">{h.previousStatus ? `${getStatusLabel(h.previousStatus)} → ` : ''}{getStatusLabel(h.newStatus)}</p>
              {h.reason && <p className="text-muted-foreground">{h.reason}</p>}
              <p className="text-xs text-muted-foreground">{formatDateTime(h.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>

      {actions.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t bg-card/95 p-3 backdrop-blur lg:static lg:rounded-xl lg:border lg:p-4">
          <div className="mx-auto flex max-w-3xl flex-wrap gap-2 lg:mx-0">
            {actions.map((action) => (
              <button
                key={action.status}
                type="button"
                disabled={statusMutation.isPending}
                onClick={() => submitAction(action)}
                className={cn('min-h-11 flex-1 rounded-lg px-4 text-sm font-semibold disabled:opacity-60 lg:flex-none', TONE_CLASS[action.tone])}
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <StatusActionDialog
        action={pendingAction}
        pending={statusMutation.isPending}
        onCancel={() => setPendingAction(null)}
        onConfirm={(action, reason) => statusMutation.mutate({ status: action.status, reason })}
      />
      {rescheduleOpen && (
        <RescheduleDialog
          open
          initialDate={apt.preferredDate}
          initialTime={apt.preferredTime}
          pending={rescheduleMutation.isPending}
          onClose={() => setRescheduleOpen(false)}
          onSave={(date, time) => rescheduleMutation.mutate({ date, time })}
        />
      )}
    </div>
  );
}
