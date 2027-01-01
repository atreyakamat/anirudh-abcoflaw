'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useExtras, type Extras } from '@/lib/extras';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, CalendarDays, Users, FileText, HelpCircle,
  CreditCard, Bell, BarChart3, ClipboardList, Settings, LogOut,
  Scale, X, Bot, FolderOpen, UserCog, MessagesSquare, ListChecks, Clock,
} from 'lucide-react';

type Role = 'ADMIN' | 'LAWYER' | 'RECEPTIONIST';
const ALL: Role[] = ['ADMIN', 'LAWYER', 'RECEPTIONIST'];

const navItems: { href: string; label: string; icon: typeof LayoutDashboard; roles: Role[]; extra?: keyof Extras }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
  { href: '/enquiries', label: 'Enquiries', icon: MessagesSquare, roles: ALL },
  { href: '/appointments', label: 'Appointments', icon: CalendarDays, roles: ALL },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays, roles: ALL },
  { href: '/clients', label: 'Clients', icon: Users, roles: ALL },
  { href: '/tasks', label: 'Tasks', icon: ListChecks, roles: ALL, extra: 'tasks' },
  { href: '/attendance', label: 'Attendance', icon: Clock, roles: ALL, extra: 'attendance' },
  { href: '/documents', label: 'Documents', icon: FolderOpen, roles: ALL },
  { href: '/payments', label: 'Payments', icon: CreditCard, roles: ALL },
  { href: '/notifications', label: 'Notifications', icon: Bell, roles: ALL },
  { href: '/blogs', label: 'Blogs', icon: FileText, roles: ALL },
  { href: '/faqs', label: 'FAQs', icon: HelpCircle, roles: ALL },
  { href: '/analytics', label: 'Analytics', icon: BarChart3, roles: ['ADMIN', 'LAWYER'] },
  { href: '/staff', label: 'Staff', icon: UserCog, roles: ['ADMIN'] },
  { href: '/automations', label: 'Automations', icon: Bot, roles: ['ADMIN', 'LAWYER'] },
  { href: '/audit-logs', label: 'Audit Logs', icon: ClipboardList, roles: ['ADMIN'] },
  { href: '/settings', label: 'Settings', icon: Settings, roles: ['ADMIN'] },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { logout, user } = useAuth();
  const { data: extras } = useExtras();

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onClose} />}

      <aside className={cn(
        'fixed inset-y-0 left-0 z-50 w-64 bg-card border-r transform transition-transform duration-200 ease-in-out lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-16 px-4 border-b">
            <Link href="/dashboard" className="flex items-center gap-2 font-bold text-lg">
              <Scale className="w-6 h-6" />
              <span>Law CRM</span>
            </Link>
            <button onClick={onClose} aria-label="Close menu" className="lg:hidden flex h-11 w-11 items-center justify-center hover:bg-accent rounded">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {navItems.filter((item) => (!user || item.roles.includes(user.role)) && (!item.extra || extras?.[item.extra])).map((item) => {
              const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={cn(
                    'flex min-h-11 items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t pb-safe">
            <div className="px-3 py-2 text-sm">
              <p className="font-medium">{user?.firstName} {user?.lastName}</p>
              <p className="text-muted-foreground text-xs">{user?.role}</p>
            </div>
            <button
              onClick={() => logout()}
              className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Logout
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}