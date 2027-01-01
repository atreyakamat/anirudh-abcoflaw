import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { can } from '../../../lib/flow';
import { dayOf, friendlyDate, fullName, today } from '../../../lib/format';
import { useGet, useSend } from '../../../lib/hooks';
import type { StaffTask, TeamMember } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { useAsk } from '../../../ui/ask';
import { Button, Choices, Empty, Field, Load, Notice, Screen, Text } from '../../../ui/core';
import { useTheme } from '../../../ui/theme';
import { ListChecks } from 'lucide-react-native';

function Form({ task }: { task?: StaffTask }) {
  const theme = useTheme();
  const ask = useAsk();
  const { user } = useSession();
  const team = useGet<TeamMember[]>('/enquiries/team');
  const send = useSend();
  const [title, setTitle] = useState(task?.title ?? '');
  const [details, setDetails] = useState(task?.details ?? '');
  const [dueOn, setDueOn] = useState(task?.dueOn ? dayOf(task.dueOn) : '');
  const [who, setWho] = useState(task?.assignedTo.id ?? user?.id ?? '');
  const [days] = useState(() => [...new Set([...(dueOn ? [dueOn] : []), ...[0, 1, 2, 3, 7, 14].map((offset) => today(offset))])].sort((a, b) => a.localeCompare(b)));
  const mayDelete = task && (task.createdBy?.id === user?.id || can(user?.role, 'extras'));

  const save = () =>
    send.mutate(
      { path: task ? `/staff-tasks/${task.id}` : '/staff-tasks', method: task ? 'PUT' : 'POST', body: { title: title.trim(), details: details.trim(), dueOn: dueOn || null, assignedToId: who } },
      { onSuccess: () => router.back() },
    );
  const remove = async () => {
    if (await ask({ title: 'Delete this task?', text: 'It cannot be brought back.', confirm: 'Delete the task' })) send.mutate({ path: `/staff-tasks/${task!.id}`, method: 'DELETE' }, { onSuccess: () => router.back() });
  };

  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label="Save the task" disabled={!title.trim() || !who} busy={send.isPending} onPress={save} /></>}>
      <Field label="What needs doing" value={title} onChangeText={setTitle} maxLength={200} />
      <Field label="Details (optional)" value={details} onChangeText={setDetails} multiline maxLength={2000} />
      <Choices label="Due (optional)" value={dueOn} onChange={(day) => setDueOn(day === dueOn ? '' : day)} options={days.map((day) => ({ value: day, label: friendlyDate(day) }))} />
      <Load query={team}>{(people) => <Choices label="Who does it" value={who} onChange={setWho} options={people.map((person) => ({ value: person.id, label: fullName(person) }))} />}</Load>
      {task?.createdBy ? <Text variant="small" color={theme.muted}>Given by {fullName(task.createdBy)}</Text> : null}
      {mayDelete ? <Button label="Delete this task" tone="link" onPress={() => void remove()} /> : null}
    </Screen>
  );
}

export default function TaskPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const open = useGet<StaffTask[]>('/staff-tasks', { whose: 'all' }, !isNew);
  const done = useGet<StaffTask[]>('/staff-tasks', { whose: 'all', state: 'done' }, !isNew);
  if (isNew) return <Form />;
  const task = [...(open.data ?? []), ...(done.data ?? [])].find((item) => item.id === id);
  if (task) return <Form key={task.id} task={task} />;
  return <Screen><Load query={open}>{() => <Load query={done}>{() => <Empty icon={ListChecks} title="This task is gone" />}</Load>}</Load></Screen>;
}
