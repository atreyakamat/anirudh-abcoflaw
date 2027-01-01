'use client';

import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import Link from 'next/link';
import { Loader2, LogOut, Scale } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const isLoginPage = pathname === '/portal/login';

  // Clients sign in with their own session cookie, separate from the staff login.
  const { data: client, error, isFetching } = useQuery({
    queryKey: ['portal-me'],
    queryFn: async () => (await api.portal.me()).data.data.client as { firstName: string },
    enabled: !isLoginPage,
    retry: false,
  });
  const signedOut = !isLoginPage && !isFetching && [401, 403].includes((error as any)?.response?.status);

  useEffect(() => {
    if (signedOut) router.replace('/portal/login');
  }, [signedOut, router]);

  const logout = async () => {
    await api.portal.logout().catch(() => null);
    queryClient.clear();
    router.replace('/portal/login');
  };

  if (!isLoginPage && !client && !(error && !signedOut)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="h-16 border-b flex items-center px-4 md:px-6">
        <Link href="/portal" className="flex items-center gap-2 font-bold text-lg"><Scale className="w-6 h-6" /><span>Client Portal</span></Link>
        <nav className="ml-8 hidden md:flex gap-1">
          <Link href="/portal" className={cn('px-3 py-2 text-sm rounded-lg', pathname === '/portal' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}>Dashboard</Link>
          <Link href="/portal/appointments" className={cn('px-3 py-2 text-sm rounded-lg', pathname === '/portal/appointments' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}>My Appointments</Link>
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <span className="text-sm text-muted-foreground">{client?.firstName}</span>
          {client && <button onClick={logout} aria-label="Sign out" className="p-2 hover:bg-accent rounded-lg"><LogOut className="w-4 h-4" /></button>}
        </div>
      </header>
      <main className="max-w-5xl mx-auto p-4 md:p-8">{children}</main>
    </div>
  );
}
