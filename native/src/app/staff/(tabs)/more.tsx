import { router, type Href } from 'expo-router';
import { Activity, CalendarDays, ChartColumn, CircleQuestionMark, FileText, IndianRupee, Newspaper, Settings, UserCog, Workflow, type LucideIcon } from 'lucide-react-native';
import { can, type Ability } from '../../../lib/flow';
import { useSession } from '../../../state/session';
import { AccountSettings } from '../../../ui/account';
import { List, Row, Screen } from '../../../ui/core';

const PAGES: { title: string; icon: LucideIcon; href: Href; needs?: Ability }[] = [
  { title: 'Calendar', icon: CalendarDays, href: '/staff/calendar' },
  { title: 'Payments', icon: IndianRupee, href: '/staff/payments' },
  { title: 'Documents', icon: FileText, href: '/staff/documents' },
  { title: 'Insights', icon: ChartColumn, href: '/staff/insights', needs: 'insights' },
  { title: 'Articles', icon: Newspaper, href: '/staff/posts', needs: 'posts' },
  { title: 'Questions and answers', icon: CircleQuestionMark, href: '/staff/faqs', needs: 'faqs' },
  { title: 'Staff accounts', icon: UserCog, href: '/staff/team', needs: 'team' },
  { title: 'Automations', icon: Workflow, href: '/staff/automations', needs: 'automations' },
  { title: 'Activity log', icon: Activity, href: '/staff/audit', needs: 'audit' },
  { title: 'Office settings', icon: Settings, href: '/staff/office', needs: 'settings' },
];

export default function More() {
  const { user } = useSession();
  return (
    <Screen inTabs>
      <List>
        {PAGES.filter(({ needs }) => !needs || can(user?.role, needs)).map(({ title, icon, href }) => <Row key={title} title={title} icon={icon} onPress={() => router.push(href)} />)}
      </List>
      <AccountSettings />
    </Screen>
  );
}
