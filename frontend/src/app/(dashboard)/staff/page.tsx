'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Plus, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { PaginatedResult, User } from '@/types';

type StaffMember = User & { username: string };
const ROLES = [
  { value: 'RECEPTIONIST', label: 'Receptionist' },
  { value: 'LAWYER', label: 'Lawyer' },
  { value: 'ADMIN', label: 'Admin' },
] as const;

const createSchema = z.object({
  firstName: z.string().trim().min(1, 'Required'),
  lastName: z.string().trim().min(1, 'Required'),
  email: z.string().trim().email('Enter a valid email'),
  username: z.string().trim().min(3, 'At least 3 characters'),
  role: z.enum(['RECEPTIONIST', 'LAWYER', 'ADMIN']),
  password: z.string().min(8, 'At least 8 characters'),
});
type CreateValues = z.infer<typeof createSchema>;

const field = 'mt-1 min-h-11 w-full rounded-lg border bg-background px-3 text-sm';
const errorText = (error: any) => error?.response?.data?.message ?? 'Request failed';

export default function StaffPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [resetFor, setResetFor] = useState<StaffMember | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: async () => (await api.users.list({ limit: 100 })).data.data as PaginatedResult<StaffMember>,
    enabled: me?.role === 'ADMIN',
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff'] });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { role: 'RECEPTIONIST' },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateValues) => api.users.create(values),
    onSuccess: () => { toast.success('Staff account created'); reset(); setCreating(false); invalidate(); },
    onError: (error) => toast.error(errorText(error)),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: { id: string; role?: string; isActive?: boolean }) => api.users.update(id, body),
    onSuccess: () => { toast.success('Saved'); invalidate(); },
    onError: (error) => toast.error(errorText(error)),
  });
  const passwordMutation = useMutation({
    mutationFn: () => api.users.resetPassword(resetFor!.id, newPassword),
    onSuccess: () => { toast.success('Password reset. They were signed out everywhere.'); setResetFor(null); setNewPassword(''); },
    onError: (error) => toast.error(errorText(error)),
  });

  if (me && me.role !== 'ADMIN') {
    return <div className="py-12 text-center text-muted-foreground">Only administrators can manage staff.</div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff</h1>
          <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">Who can sign in, and what they can do.</p>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add<span className="hidden sm:inline"> staff</span>
        </button>
      </div>

      <ul className="space-y-3" aria-label="Staff accounts">
        {isLoading ? [...Array(3)].map((_, i) => <li key={i} className="h-24 animate-pulse rounded-xl bg-muted/60" />) :
        data?.items?.map((member) => {
          const isMe = member.id === me?.id;
          return (
            <li key={member.id} className={cn('rounded-xl border bg-card p-4 shadow-xs', !member.isActive && 'opacity-60')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{member.firstName} {member.lastName}{isMe && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}</p>
                  <p className="truncate text-sm text-muted-foreground">{member.email} · @{member.username}</p>
                </div>
                <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium', member.isActive ? 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300' : 'bg-muted text-muted-foreground')}>
                  {member.isActive ? 'Active' : 'Deactivated'}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`role-${member.id}`}>Role for {member.firstName}</label>
                <select
                  id={`role-${member.id}`}
                  value={member.role}
                  disabled={isMe || updateMutation.isPending}
                  onChange={(e) => updateMutation.mutate({ id: member.id, role: e.target.value })}
                  className="min-h-11 rounded-lg border bg-background px-3 text-sm disabled:opacity-60"
                >
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
                <button type="button" onClick={() => setResetFor(member)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-accent">
                  <KeyRound className="h-4 w-4" aria-hidden="true" /> Reset password
                </button>
                {!isMe && (
                  <button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() => updateMutation.mutate({ id: member.id, isActive: !member.isActive })}
                    className="min-h-11 rounded-lg border px-3 text-sm font-medium hover:bg-accent disabled:opacity-60"
                  >
                    {member.isActive ? 'Deactivate' : 'Reactivate'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Deactivating an account or resetting its password signs that person out of every device immediately.</p>

      <Dialog open={creating} onOpenChange={(open) => !open && setCreating(false)}>
        <DialogContent onClose={() => setCreating(false)}>
          <DialogHeader>
            <DialogTitle>Add staff member</DialogTitle>
            <DialogDescription>They sign in with the username and password you set here.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit((values) => createMutation.mutate(values))} className="mt-4 space-y-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium">First name<input {...register('firstName')} className={field} />{errors.firstName && <span role="alert" className="text-xs text-destructive">{errors.firstName.message}</span>}</label>
              <label className="text-sm font-medium">Last name<input {...register('lastName')} className={field} />{errors.lastName && <span role="alert" className="text-xs text-destructive">{errors.lastName.message}</span>}</label>
            </div>
            <label className="block text-sm font-medium">Email<input {...register('email')} type="email" inputMode="email" className={field} />{errors.email && <span role="alert" className="text-xs text-destructive">{errors.email.message}</span>}</label>
            <label className="block text-sm font-medium">Username<input {...register('username')} autoCapitalize="none" className={field} />{errors.username && <span role="alert" className="text-xs text-destructive">{errors.username.message}</span>}</label>
            <label className="block text-sm font-medium">Role
              <select {...register('role')} className={field}>{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select>
            </label>
            <label className="block text-sm font-medium">Temporary password<input {...register('password')} type="password" autoComplete="new-password" className={field} />{errors.password && <span role="alert" className="text-xs text-destructive">{errors.password.message}</span>}</label>
            <DialogFooter className="gap-2 pt-2">
              <button type="button" onClick={() => setCreating(false)} className="min-h-11 rounded-lg border px-4 text-sm font-medium hover:bg-accent">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{createMutation.isPending ? 'Creating…' : 'Create account'}</button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetFor} onOpenChange={(open) => !open && setResetFor(null)}>
        <DialogContent onClose={() => setResetFor(null)}>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>Set a new password for {resetFor?.firstName} {resetFor?.lastName}.</DialogDescription>
          </DialogHeader>
          <label className="mt-4 block text-sm font-medium">New password
            <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={field} />
          </label>
          {newPassword.length > 0 && newPassword.length < 8 && <p role="alert" className="mt-1 text-xs text-destructive">At least 8 characters</p>}
          <DialogFooter className="mt-6 gap-2">
            <button type="button" onClick={() => setResetFor(null)} className="min-h-11 rounded-lg border px-4 text-sm font-medium hover:bg-accent">Cancel</button>
            <button type="button" disabled={newPassword.length < 8 || passwordMutation.isPending} onClick={() => passwordMutation.mutate()} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {passwordMutation.isPending ? 'Saving…' : 'Reset password'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
