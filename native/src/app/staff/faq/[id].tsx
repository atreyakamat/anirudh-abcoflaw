import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { can } from '../../../lib/flow';
import { useGet, useSend } from '../../../lib/hooks';
import type { Faq } from '../../../lib/types';
import { useSession } from '../../../state/session';
import { useAsk } from '../../../ui/ask';
import { Button, Choices, Field, Load, Notice, Screen } from '../../../ui/core';

function Editor({ faq }: { faq?: Faq }) {
  const ask = useAsk();
  const { user } = useSession();
  const send = useSend();
  const [question, setQuestion] = useState(faq?.question ?? '');
  const [answer, setAnswer] = useState(faq?.answer ?? '');
  const [visible, setVisible] = useState(faq?.isVisible ?? true);
  const back = { onSuccess: () => router.back() };
  const save = () => send.mutate({ path: faq ? `/faqs/${faq.id}` : '/faqs', method: faq ? 'PUT' : 'POST', body: { question: question.trim(), answer: answer.trim(), isVisible: visible } }, back);
  const remove = async () => {
    if (await ask({ title: 'Delete this question?', confirm: 'Delete the question', danger: true })) send.mutate({ path: `/faqs/${faq!.id}`, method: 'DELETE' }, back);
  };
  return (
    <Screen footer={<>{send.error ? <Notice text={send.error.message} /> : null}<Button label="Save" disabled={!question.trim() || !answer.trim()} busy={send.isPending} onPress={save} /></>}>
      <Field label="Question" value={question} onChangeText={setQuestion} maxLength={120} />
      <Field label="Answer" value={answer} onChangeText={setAnswer} multiline />
      <Choices label="Who can see it" value={visible ? 'yes' : 'no'} onChange={(value) => setVisible(value === 'yes')} options={[{ value: 'yes', label: 'Everyone' }, { value: 'no', label: 'Hidden' }]} />
      {faq && can(user?.role, 'deletePosts') ? <Button label="Delete this question" tone="danger" onPress={() => void remove()} /> : null}
    </Screen>
  );
}

export default function EditFaq() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const query = useGet<Faq[]>('/faqs/all', undefined, !isNew);
  if (isNew) return <Editor />;
  const faq = query.data?.find((item) => item.id === id);
  return faq ? <Editor faq={faq} /> : <Screen><Load query={query}>{() => <Notice text="This question is no longer here." />}</Load></Screen>;
}
