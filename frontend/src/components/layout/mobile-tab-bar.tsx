'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, CalendarDays, LayoutDashboard, Menu, MessagesSquare } from 'lucide-react';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

const tabs = [
  { href: '/dashboard', label: 'Today', icon: LayoutDashboard },
  { href: '/enquiries', label: 'Enquiries', icon: MessagesSquare },
  { href: '/appointments', label: 'Bookings', icon: CalendarDays },
  { href: '/notifications', label: 'Alerts', icon: Bell },
] as const;

interface MobileTabBarProps {
  onMoreClick: () => void;
}

/** Thumb-reach primary navigation for phones; the full menu lives behind "More". Hidden from lg up. */
export function MobileTabBar({ onMoreClick }: MobileTabBarProps) {
  const pathname = usePathname();

  // Shares the topbar's query key so one request serves both.
  const { data: unread = 0 } = useQuery({
    queryKey: ['topbar-notifications'],
    queryFn: async () => {
      const res = await api.notifications.list({ limit: 10 }).catch(() => null);
      return (res?.data?.data?.items ?? []) as { isRead: boolean }[];
    },
    refetchInterval: 30000,
    select: (items) => items.filter((n) => !n.isRead).length,
  });

  const tabClass = 'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary';

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur pb-safe lg:hidden"
    >
      <ul className="flex">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <li key={href} className="flex flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(tabClass, active ? 'text-primary' : 'text-muted-foreground')}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {href === '/notifications' && unread > 0 && (
                    <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-4 text-white">
                      <span className="sr-only">{unread} unread</span>
                      <span aria-hidden="true">{unread > 9 ? '9+' : unread}</span>
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1">
          <button type="button" onClick={onMoreClick} className={cn(tabClass, 'text-muted-foreground')}>
            <Menu className="h-5 w-5" aria-hidden="true" />
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}
