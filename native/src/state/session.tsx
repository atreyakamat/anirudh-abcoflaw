import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useQueryClient } from '@tanstack/react-query';
import { request, restore, setDemoServer, setServer, setSession, whenSignedOut, type Session } from '../lib/api';
import { refreshStaffAlerts, turnOffAlerts } from '../lib/alerts';
import { DEMO_CLIENT, DEMO_STAFF, demoServer, resetDemo } from '../lib/demo';
import { forgetFiles } from '../lib/files';
import { PRACTICE } from '../lib/server';
import { read, write } from '../lib/storage';
import type { Person, Role } from '../lib/types';

/** Long enough to take a call or pick a file, short enough for a phone left on a desk. */
const LOCK_AFTER_MS = 60_000;

interface SessionValue {
  ready: boolean;
  session: Session | null;
  user: Person | null;
  isDemo: boolean;
  server: string;
  notice: string | null;
  locked: boolean;
  lockOn: boolean;
  chooseServer: (url: string) => Promise<void>;
  signInStaff: (username: string, password: string) => Promise<void>;
  signInClient: (phone: string, code: string) => Promise<void>;
  startDemo: (role: Role) => Promise<void>;
  signOut: () => Promise<void>;
  unlock: () => Promise<void>;
  setLock: (on: boolean) => Promise<boolean>;
}

const Context = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = use(Context);
  if (!value) throw new Error('useSession needs SessionProvider');
  return value;
}

const confirmOwner = async () =>
  (await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock AB & Co. Legal', cancelLabel: 'Cancel' })).success;

export function SessionProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient();
  const [ready, setReady] = useState(false);
  const [session, setCurrent] = useState<Session | null>(null);
  const [server, setServerName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [lockOn, setLockOn] = useState(false);
  const [locked, setLocked] = useState(false);
  const leftAt = useRef<number | null>(null);

  const open = useCallback(
    async (next: Session) => {
      queries.clear();
      setSession(next);
      // The demo starts fresh every time, so it is never written to the phone.
      if (next.mode === 'live') await write('session', next);
      setNotice(null);
      setCurrent(next);
    },
    [queries],
  );

  const close = useCallback(
    async (message: string | null) => {
      setSession(null);
      setCurrent(null);
      setNotice(message);
      setLocked(false);
      setLockOn(false);
      queries.clear();
      forgetFiles();
      await Promise.all([write('session', null), write('appLock', null), turnOffAlerts()]);
    },
    [queries],
  );

  useEffect(() => {
    setDemoServer(demoServer);
    whenSignedOut(() => void close('Your sign-in has ended. Please sign in again.'));
    forgetFiles();
    void (async () => {
      const [saved, savedServer, lock] = await Promise.all([restore(), read<string>('server'), read<boolean>('appLock')]);
      const address = savedServer ?? PRACTICE;
      if (address) setServer(address);
      setServerName(address);
      setLockOn(Boolean(lock));
      setLocked(Boolean(lock && saved));
      setCurrent(saved);
      setReady(true);
      if (saved && saved.user.role !== 'CLIENT') void refreshStaffAlerts().catch(() => {});
    })();
  }, [close]);

  useEffect(() => {
    if (!lockOn) return;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active') {
        if (leftAt.current && Date.now() - leftAt.current > LOCK_AFTER_MS) setLocked(true);
        leftAt.current = null;
      }
    });
    return () => listener.remove();
  }, [lockOn]);

  const value = useMemo<SessionValue>(
    () => ({
      ready,
      session,
      user: session?.user ?? null,
      isDemo: session?.mode === 'demo',
      server,
      notice,
      locked,
      lockOn,
      async chooseServer(url) {
        const previous = server;
        setServer(url);
        try {
          // Any public list proves that the address is really this practice's server.
          const settings = await request<unknown>('/settings');
          if (!Array.isArray(settings)) throw new Error('This address answered, but it is not the practice server');
        } catch (error) {
          setServer(previous);
          throw error;
        }
        await write('server', url);
        setServerName(url);
      },
      async signInStaff(username, password) {
        const { user, accessToken, refreshToken } = await request<{ user: Person; accessToken: string; refreshToken: string }>(
          '/auth/mobile/login',
          { method: 'POST', body: { username: username.trim(), password } },
        );
        await open({ mode: 'live', user, accessToken, refreshToken });
      },
      async signInClient(phone, code) {
        const { user, token } = await request<{ user: Person; token: string }>('/portal/verify-otp', {
          method: 'POST',
          body: { phone, code, native: true },
        });
        await open({ mode: 'live', user, accessToken: token });
      },
      async startDemo(role) {
        resetDemo();
        await open({ mode: 'demo', user: role === 'CLIENT' ? DEMO_CLIENT : DEMO_STAFF[role], accessToken: 'demo' });
      },
      async signOut() {
        if (session?.mode === 'live' && session.refreshToken) {
          // Best effort: with no connection the phone still forgets the session.
          await request('/auth/mobile/logout', { method: 'POST', body: { refreshToken: session.refreshToken } }).catch(() => {});
        }
        await close(null);
      },
      async unlock() {
        if (await confirmOwner()) setLocked(false);
      },
      async setLock(on) {
        if (Platform.OS === 'web') return false;
        if (on && (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return false;
        if (!(await confirmOwner())) return lockOn;
        await write('appLock', on || null);
        setLockOn(on);
        return on;
      },
    }),
    [ready, session, server, notice, locked, lockOn, open, close],
  );

  return <Context value={value}>{children}</Context>;
}
