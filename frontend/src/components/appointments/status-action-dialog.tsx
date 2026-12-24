'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TONE_CLASS, type FlowAction } from '@/lib/appointment-flow';
import { cn } from '@/lib/utils';

interface StatusActionDialogProps {
  action: FlowAction | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (action: FlowAction, reason?: string) => void;
}

/** Confirms a status change; steps that are hard to undo (reject, cancel) collect an optional reason for the audit trail. */
export function StatusActionDialog({ action, pending, onCancel, onConfirm }: StatusActionDialogProps) {
  const [reason, setReason] = useState('');

  const close = () => {
    setReason('');
    onCancel();
  };

  return (
    <Dialog open={!!action} onOpenChange={(open) => !open && close()}>
      {action && (
        <DialogContent onClose={close}>
          <DialogHeader>
            <DialogTitle>{action.label}?</DialogTitle>
            <DialogDescription>
              {action.needsReason
                ? 'This is recorded in the appointment history. A reason helps you and your team later.'
                : 'The appointment history will record this change.'}
            </DialogDescription>
          </DialogHeader>

          {action.needsReason && (
            <div className="mt-4">
              <label htmlFor="status-reason" className="text-sm font-medium">Reason (optional)</label>
              <textarea
                id="status-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                maxLength={500}
                className="mt-1 w-full rounded-lg border bg-background p-3 text-sm"
              />
            </div>
          )}

          <DialogFooter className="mt-6 gap-2">
            <button type="button" onClick={close} className="min-h-11 rounded-lg border px-4 text-sm font-medium hover:bg-accent">
              Keep as is
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => onConfirm(action, reason.trim() || undefined)}
              className={cn('min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60', TONE_CLASS[action.tone === 'neutral' ? 'primary' : action.tone])}
            >
              {pending ? 'Saving…' : action.label}
            </button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
