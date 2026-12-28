import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useGet, useSend } from '../../../lib/hooks';
import { isEmail } from '../../../lib/practice';
import type { Page, StaffMember, StaffRole } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { useAsk } from '../../../ui/ask';
import { Button, Choices, Field, Load, Notice, Screen, Section, Text } from '../../../ui/core';
import { useTheme } from '../../../ui/theme';

const ROLES: { value: StaffRole; label: string }[] = [{ value: 'LAWYER', label: 'Lawyer' }, { value: 'RECEPTIONIST', label: 'Receptionist' }, { value: 'ADMIN', label: 'Admin' }];

function Editor({ member }: { member?: StaffMember }) {
  const theme = useTheme();
  const ask = useAsk();
  const { user } = useSession();
  const send = useSend();
  const [form, setForm] = useState({ firstName: member?.firstName ?? '', lastName: member?.lastName ?? '', email: member?.email ?? '', username: '', password: '' });
  const [role, setRole] = useState<StaffRole>(member?.role ?? 'RECEPTIONIST');
  const [passwordSet, setPasswordSet] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((old) => ({ ...old, [key]: value }));
  const { firstName, lastName, email, username, password } = form;
  const profile = { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim().toLowerCase(), role };
  const ready = profile.firstName && profile.lastName && isEmail(email) && (member || (username.trim().length >= 3 && password.length >= 8));
  // Losing your own admin rights by accident would lock everyone out of this page.
  const isMe = member?.id === user?.id;

  const save = () => send.mutate({ path: member ? `/users/${member.id}` : '/users', method: member ? 'PUT' : 'POST', body: member ? profile : { ...profile, username: username.trim(), password } }, { onSuccess: () => router.back() });
  const setActive = async (isActive: boolean) => {
    if (!isActive && !(await ask({ title: `Switch off ${member!.firstName}'s account?`, text: 'They are signed out everywhere and cannot sign in. You can switch it on again.', confirm: 'Switch off the account', danger: true }))) return;
    send.mutate({ path: `/users/${member!.id}`, method: 'PUT', body: { isActive } }, { onSuccess: () => router.back() });
  };
  const changePassword = () => send.mutate({ path: `/users/${member!.id}/password`, method: 'PUT', body: { newPassword: password } }, { onSuccess: () => { set('password')(''); setPasswordSet(true); } });

  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label={member ? 'Save changes' : 'Create the account'} disabled={!ready} busy={send.isPending} onPress={save} /></>}>
      <Field label="First name" value={firstName} onChangeText={set('firstName')} />
      <Field label="Last name" value={lastName} onChangeText={set('lastName')} />
      <Field label="Email" value={email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      {isMe ? null : <Choices<StaffRole> label="Role" value={role} onChange={setRole} options={ROLES} />}
      {member ? (
        <>
          <Section title="New password">
            {passwordSet ? <Notice tone="good" text="The password is changed. They have to sign in again." /> : null}
            <Field label="Password" value={password} onChangeText={(value) => { setPasswordSet(false); set('password')(value); }} secureTextEntry autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters." />
            <Button label="Set the new password" tone="quiet" disabled={password.length < 8 || send.isPending} onPress={changePassword} />
          </Section>
          {isMe ? <Text variant="small" color={theme.muted}>This is your own account, so its role and access cannot be changed here.</Text>
            : <Button label={member.isActive ? 'Switch off this account' : 'Switch this account on'} tone={member.isActive ? 'danger' : 'quiet'} onPress={() => void setActive(!member.isActive)} />}
        </>
      ) : (
        <>
          <Field label="Username" value={username} onChangeText={set('username')} autoCapitalize="none" autoCorrect={false} hint="At least 3 letters." />
          <Field label="Password" value={password} onChangeText={set('password')} secureTextEntry autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters." />
        </>
      )}
    </Screen>
  );
}

export default function EditMember() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const query = useGet<Page<StaffMember>>('/users', { limit: 100 }, !isNew);
  if (isNew) return <Editor />;
  const member = query.data?.items.find((item) => item.id === id);
  return member ? <Editor member={member} /> : <Screen><Load query={query}>{() => <Notice text="This account is no longer here." />}</Load></Screen>;
}
