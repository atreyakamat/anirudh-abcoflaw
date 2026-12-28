import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { IndianRupee } from 'lucide-react-native';
import { request } from '../../lib/api';
import { can, type Tone } from '../../lib/flow';
import { fullName, METHODS, rupees, when } from '../../lib/format';
import { useRefresh, useSend } from '../../lib/hooks';
import type { Page, Payment, PaymentStatus } from '../../lib/types';
import { useSession } from '../../state/session';
import { useAsk } from '../../ui/ask';
import { Badge, Button, Choices, Empty, List, Load, Notice, Row, Screen, Text } from '../../ui/core';
import { useTheme } from '../../ui/theme';

const TONES: Record<PaymentStatus, Tone> = { PAID: 'good', PENDING: 'warn', PARTIAL: 'info', VOID: 'neutral' };
type Filter = '' | PaymentStatus;

export default function Payments() {
  const theme = useTheme();
  const ask = useAsk();
  const { user } = useSession();
  const [status, setStatus] = useState<Filter>('');
  const send = useSend();
  const payments = useInfiniteQuery({
    queryKey: ['payments', 'list', status],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => request<Page<Payment>>('/payments', { query: { status, page: pageParam, limit: 30 } }),
    getNextPageParam: (last) => (last.hasNextPage ? last.page + 1 : undefined),
  });
  const refresh = useRefresh(payments);

  const markPaid = async (p: Payment) => {
    if (await ask({ title: `Mark ${rupees(p.amount)} as received?`, text: `${fullName(p.client)}, ${METHODS[p.method]}`, confirm: 'Mark as received' })) {
      send.mutate({ path: `/payments/${p.id}`, method: 'PUT', body: { status: 'PAID' } });
    }
  };

  return (
    <Screen {...refresh}>
      <Choices<Filter> value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, { value: 'PENDING', label: 'Not received' }, { value: 'PARTIAL', label: 'Partly received' }, { value: 'PAID', label: 'Received' }]} />
      {send.error ? <Notice text={send.error.message} /> : null}
      <Load query={payments}>
        {({ pages }) => {
          const items = pages.flatMap((page) => page.items);
          return items.length ? (
            <List>
              {items.map((p) => (
                <Row
                  key={p.id} title={`${rupees(p.amount)}, ${fullName(p.client)}`} subtitle={`${METHODS[p.method]}, ${when(p.paidAt ?? p.createdAt)}`} note={p.referenceNumber ?? undefined}
                  right={<Badge label={p.status === 'PAID' ? 'Received' : p.status === 'PENDING' ? 'Not received' : p.status === 'PARTIAL' ? 'Partly' : 'Void'} tone={TONES[p.status]} />}
                  onPress={p.status !== 'PAID' && p.status !== 'VOID' && can(user?.role, 'recordPayments') ? () => void markPaid(p) : undefined}
                />
              ))}
            </List>
          ) : <Empty icon={IndianRupee} title="No payments here" />;
        }}
      </Load>
      {payments.hasNextPage ? <Button label="Show more" tone="quiet" busy={payments.isFetchingNextPage} onPress={() => void payments.fetchNextPage()} /> : null}
      <Text variant="small" color={theme.muted}>Payments are recorded from the consultation they belong to. The app keeps a record; it does not take money.</Text>
    </Screen>
  );
}
