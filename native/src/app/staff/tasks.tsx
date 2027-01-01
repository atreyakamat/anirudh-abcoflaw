import { useState } from 'react';
import { router } from 'expo-router';
import { Circle, CircleCheck, ListChecks, Plus } from 'lucide-react-native';
import { dayOf, friendlyDate, fullName, today, when } from '../../lib/format';
import { useGet, useRefresh, useSend } from '../../lib/hooks';
import type { StaffTask } from '../../lib/types';
import { Badge, Button, Choices, Empty, List, Load, Notice, Row, Screen } from '../../ui/core';

type View = 'mine' | 'all' | 'done';

export default function Tasks() {
  const [view, setView] = useState<View>('mine');
  const tasks = useGet<StaffTask[]>('/staff-tasks', view === 'done' ? { whose: 'all', state: 'done' } : { whose: view });
  const refresh = useRefresh(tasks);
  const send = useSend();
  return (
    <Screen {...refresh}>
      <Button label="Add a task" icon={Plus} onPress={() => router.push({ pathname: '/staff/task/[id]', params: { id: 'new' } })} />
      <Choices<View> value={view} onChange={setView} options={[{ value: 'mine', label: 'Mine' }, { value: 'all', label: 'Everyone' }, { value: 'done', label: 'Done' }]} />
      {send.error ? <Notice text={send.error.message} /> : null}
      <Load query={tasks}>
        {(items) => items.length ? (
          <List>
            {items.map((task) => {
              const late = !task.doneAt && task.dueOn && dayOf(task.dueOn) < today();
              return (
                <Row
                  key={task.id} title={task.title}
                  subtitle={[view === 'mine' ? '' : fullName(task.assignedTo), task.doneAt ? `done ${when(task.doneAt).toLowerCase()}` : task.dueOn ? `due ${friendlyDate(task.dueOn).toLowerCase()}` : ''].filter(Boolean).join(', ') || undefined}
                  right={late ? <Badge label="Late" tone="bad" /> : undefined}
                  aside={<Button label={task.doneAt ? 'Undo' : 'Done'} icon={task.doneAt ? CircleCheck : Circle} tone="link" disabled={send.isPending} onPress={() => send.mutate({ path: `/staff-tasks/${task.id}`, method: 'PUT', body: { done: !task.doneAt } })} />}
                  onPress={() => router.push({ pathname: '/staff/task/[id]', params: { id: task.id } })}
                />
              );
            })}
          </List>
        ) : <Empty icon={ListChecks} title={view === 'done' ? 'Nothing done yet' : 'No open tasks'} />}
      </Load>
    </Screen>
  );
}
