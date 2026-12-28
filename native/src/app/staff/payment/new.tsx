import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { fullName, longDate } from '../../../lib/format';
import { useGet, useSend } from '../../../lib/hooks';
import type { Appointment, PaymentMethod, PaymentStatus } from '../../../lib/types';
import { Button, Choices, Field, Load, Notice, Screen, Text } from '../../../ui/core';

export default function NewPayment() {
  const { appointmentId } = useLocalSearchParams<{ appointmentId: string }>();
  const booking = useGet<Appointment>(`/appointments/${appointmentId}`);
  const send = useSend();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('GPAY');
  const [status, setStatus] = useState<PaymentStatus>('PAID');
  const [reference, setReference] = useState('');
  const valid = /^\d{1,7}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0;

  const save = () =>
    send.mutate(
      { path: '/payments', body: { appointmentId, amount: Number(amount), method, status, referenceNumber: reference.trim() || undefined } },
      { onSuccess: () => router.back() },
    );

  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label="Save payment" disabled={!valid || !booking.data} busy={send.isPending} onPress={save} /></>}>
      <Load query={booking}>{(a) => <Text>{fullName(a.client)}, consultation on {longDate(a.preferredDate)}</Text>}</Load>
      <Field label="Amount in rupees" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={amount && !valid ? 'Enter an amount like 1500 or 1500.50' : undefined} />
      <Choices<PaymentMethod> label="Paid by" value={method} onChange={setMethod} options={[{ value: 'GPAY', label: 'Google Pay' }, { value: 'CASH', label: 'Cash' }, { value: 'BANK_TRANSFER', label: 'Bank transfer' }]} />
      <Choices<PaymentStatus> label="Received?" value={status} onChange={setStatus} options={[{ value: 'PAID', label: 'In full' }, { value: 'PARTIAL', label: 'In part' }, { value: 'PENDING', label: 'Not yet' }]} />
      <Field label="Reference (optional)" value={reference} onChangeText={setReference} hint="UPI or bank reference, or the receipt number." />
    </Screen>
  );
}
