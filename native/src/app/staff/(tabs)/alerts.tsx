import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, Mail, Phone } from 'lucide-react-native';
import { when } from '../../../lib/format';
import { useGet, useRefresh, useSend } from '../../../lib/hooks';
import type { Alert, Page } from '../../../lib/types';
import { Button, Card, Empty, Load, Notice, Screen, Text } from '../../../ui/core';
import { space, useTheme } from '../../../ui/theme';

export default function Alerts() {
  const theme = useTheme();
  const alerts = useGet<Page<Alert>>('/notifications', { limit: 50 });
  const refresh = useRefresh(alerts);
  const send = useSend();
  const markRead = (alert: Alert) => !alert.isRead && send.mutate({ path: `/notifications/${alert.id}/read` });

  return (
    <Screen inTabs {...refresh}>
      {send.error ? <Notice text={send.error.message} /> : null}
      <Load query={alerts}>
        {({ items }) => (
          <>
            {items.some((a) => !a.isRead) ? <Button label="Mark all as read" tone="link" onPress={() => send.mutate({ path: '/notifications/read-all' })} style={{ alignSelf: 'flex-end' }} /> : null}
            {items.length === 0 ? <Empty icon={Bell} title="No alerts" text="New bookings, changes and website messages show up here." /> : null}
            {items.map((alert) => {
              const { appointmentId, enquiryId, email, phone, kind } = alert.data ?? {};
              return (
                <Card key={alert.id} style={alert.isRead ? undefined : { borderColor: theme.gold }}>
                  <Text variant={alert.isRead ? 'body' : 'bold'}>{alert.title}</Text>
                  <Text variant="small" color={theme.muted}>{alert.message}</Text>
                  <Text variant="small" color={theme.muted}>{when(alert.createdAt)}{alert.isRead ? '' : '. New'}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                    {appointmentId ? <Button label="Open" tone="link" onPress={() => { markRead(alert); router.push({ pathname: '/staff/booking/[id]', params: { id: appointmentId } }); }} /> : null}
                    {enquiryId ? <Button label="Open" tone="link" onPress={() => { markRead(alert); router.push({ pathname: '/staff/enquiry/[id]', params: { id: enquiryId } }); }} /> : null}
                    {kind === 'TASK' ? <Button label="Open tasks" tone="link" onPress={() => { markRead(alert); router.push('/staff/tasks'); }} /> : null}
                    {kind === 'WEBSITE_ENQUIRY' && email ? <Button label="Email" icon={Mail} tone="link" onPress={() => { markRead(alert); void Linking.openURL(`mailto:${email}`); }} /> : null}
                    {kind === 'WEBSITE_ENQUIRY' && phone ? <Button label="Call" icon={Phone} tone="link" onPress={() => { markRead(alert); void Linking.openURL(`tel:${phone}`); }} /> : null}
                    {alert.isRead ? null : <Button label="Mark as read" tone="link" onPress={() => markRead(alert)} />}
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </Load>
    </Screen>
  );
}
