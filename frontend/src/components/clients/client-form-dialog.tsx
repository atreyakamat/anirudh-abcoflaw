'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Client } from '@/types';

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  email: z.string().trim().email('Enter a valid email'),
  phone: z.string().trim().regex(/^\+?[0-9\s-]{7,15}$/, 'Enter a valid phone number'),
  notes: z.string().max(2000).optional(),
});
type FormValues = z.infer<typeof schema>;

interface ClientFormDialogProps {
  open: boolean;
  client?: Client;
  onClose: () => void;
}

const field = 'mt-1 min-h-11 w-full rounded-lg border bg-background px-3 text-sm';

export function ClientFormDialog({ open, client, onClose }: ClientFormDialogProps) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (open) {
      reset({
        firstName: client?.firstName ?? '',
        lastName: client?.lastName ?? '',
        email: client?.email ?? '',
        phone: client?.phone ?? '',
        notes: client?.notes ?? '',
      });
    }
  }, [open, client, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => (client ? api.clients.update(client.id, values) : api.clients.create(values)),
    onSuccess: () => {
      toast.success(client ? 'Client updated' : 'Client added');
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      if (client) queryClient.invalidateQueries({ queryKey: ['client', client.id] });
      onClose();
    },
    onError: (error: any) => toast.error(error?.response?.data?.message ?? 'Could not save the client'),
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent onClose={onClose}>
        <DialogHeader>
          <DialogTitle>{client ? 'Edit client' : 'Add client'}</DialogTitle>
          <DialogDescription>Contact details used for appointments, reminders and WhatsApp.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="mt-4 space-y-3" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium">First name
              <input {...register('firstName')} autoComplete="given-name" className={field} aria-invalid={!!errors.firstName} />
              {errors.firstName && <span role="alert" className="text-xs text-destructive">{errors.firstName.message}</span>}
            </label>
            <label className="text-sm font-medium">Last name
              <input {...register('lastName')} autoComplete="family-name" className={field} aria-invalid={!!errors.lastName} />
              {errors.lastName && <span role="alert" className="text-xs text-destructive">{errors.lastName.message}</span>}
            </label>
          </div>
          <label className="block text-sm font-medium">Phone
            <input {...register('phone')} type="tel" inputMode="tel" autoComplete="tel" className={field} aria-invalid={!!errors.phone} />
            {errors.phone && <span role="alert" className="text-xs text-destructive">{errors.phone.message}</span>}
          </label>
          <label className="block text-sm font-medium">Email
            <input {...register('email')} type="email" inputMode="email" autoComplete="email" className={field} aria-invalid={!!errors.email} />
            {errors.email && <span role="alert" className="text-xs text-destructive">{errors.email.message}</span>}
          </label>
          <label className="block text-sm font-medium">Notes
            <textarea {...register('notes')} rows={3} className="mt-1 w-full rounded-lg border bg-background p-3 text-sm" />
          </label>
          <DialogFooter className="gap-2 pt-2">
            <button type="button" onClick={onClose} className="min-h-11 rounded-lg border px-4 text-sm font-medium hover:bg-accent">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {mutation.isPending ? 'Saving…' : client ? 'Save changes' : 'Add client'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
