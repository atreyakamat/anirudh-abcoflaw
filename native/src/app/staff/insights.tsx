import { View } from 'react-native';
import { STATUS } from '../../lib/flow';
import { monthTitle, rupees, sentence } from '../../lib/format';
import { useGet, useRefresh } from '../../lib/hooks';
import type { DashboardStats } from '../../lib/types';
import { Card, Load, Screen, Section, Text } from '../../ui/core';
import { space, useTheme } from '../../ui/theme';

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  const theme = useTheme();
  return (
    <Card style={{ flexGrow: 1, flexBasis: '45%' }}>
      <Text variant="small" color={theme.muted}>{label}</Text>
      <Text variant="title">{value}</Text>
      {note ? <Text variant="small" color={theme.muted}>{note}</Text> : null}
    </Card>
  );
}

function Bars({ rows }: { rows: { label: string; value: number; text: string }[] }) {
  const theme = useTheme();
  const most = Math.max(1, ...rows.map((row) => row.value));
  return (
    <Card style={{ gap: space.md }}>
      {rows.map(({ label, value, text }) => (
        <View key={label} accessible accessibilityLabel={`${label}: ${text}`} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="small">{label}</Text>
            <Text variant="label">{text}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.fill }}>
            <View style={{ height: 8, borderRadius: 4, width: `${(value / most) * 100}%`, backgroundColor: theme.gold }} />
          </View>
        </View>
      ))}
    </Card>
  );
}

export default function Insights() {
  const stats = useGet<DashboardStats>('/analytics/dashboard');
  const revenue = useGet<{ month: string; revenue: number }[]>('/analytics/revenue', { months: 6 });
  const refresh = useRefresh(stats, revenue);
  return (
    <Screen {...refresh}>
      <Load query={stats}>
        {(s) => (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <Figure label="Received" value={rupees(s.totalRevenue)} />
              <Figure label="Not received" value={rupees(s.pendingPayments.total)} note={`${s.pendingPayments.count} ${s.pendingPayments.count === 1 ? 'payment' : 'payments'}`} />
              <Figure label="Clients" value={String(s.totalClients)} />
              <Figure label="Completed" value={`${s.practiceInsights.completionRate}%`} note={`of ${s.practiceInsights.totalAppointmentsCount} consultations`} />
            </View>
            {s.practiceInsights.topPracticeArea ? <Text>Most asked about: {s.practiceInsights.topPracticeArea} ({s.practiceInsights.topPracticeShare}%).</Text> : null}
            <Section title="Consultations by status"><Bars rows={s.statusCounts.map(({ status, count }) => ({ label: STATUS[status].label, value: count, text: String(count) }))} /></Section>
            <Section title="Where bookings come from"><Bars rows={s.sourceCounts.map(({ source, count }) => ({ label: sentence(source), value: count, text: String(count) }))} /></Section>
          </>
        )}
      </Load>
      <Section title="Money received by month">
        <Load query={revenue}>{(rows) => <Bars rows={rows.map((row) => ({ label: monthTitle(row.month), value: row.revenue, text: rupees(row.revenue) }))} />}</Load>
      </Section>
    </Screen>
  );
}
