'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface RescheduleDialogProps {
  open: boolean;
  initialDate: string;
  initialTime: string;
  pending: boolean;
  onClose: () => void;
  onSave: (date: string, time: string) => void;
}

export function RescheduleDialog({ open, initialDate, initialTime, pending, onClose, onSave }: RescheduleDialogProps) {
  const [date, setDate] = useState(initialDate.slice(0, 10));
  const [time, setTime] = useState(initialTime);
  const today = new Date().toISOString().slice(0, 10);
  const valid = date >= today && /^\d{2}:\d{2}$/.test(time);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent onClose={onClose}>
        <DialogHeader>
          <DialogTitle>Reschedule consultation</DialogTitle>
          <DialogDescription>Pick the new date and time. The client is not notified automatically.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">
            Date
            <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" />
          </label>
          <label className="text-sm font-medium">
            Time
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" />
          </label>
        </div>
        {!valid && <p className="mt-2 text-sm text-destructive" role="alert">Choose a date that is today or later, and a time.</p>}
        <DialogFooter className="mt-6 gap-2">
          <button type="button" onClick={onClose} className="min-h-11 rounded-lg border px-4 text-sm font-medium hover:bg-accent">Cancel</button>
          <button
            type="button"
            disabled={!valid || pending}
            onClick={() => onSave(date, time)}
            className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {pending ? 'Saving…' : 'Save new time'}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
