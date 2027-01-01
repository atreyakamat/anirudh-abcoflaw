import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, Text } from './core';
import { space, useTheme } from './theme';

interface Question {
  title: string;
  text?: string;
  confirm: string;
  danger?: boolean;
  /** Label of an optional reason box. */
  reason?: string;
}

type Answer = { reason: string } | null;
const Context = createContext<(question: Question) => Promise<Answer>>(async () => null);

/** Asks before a step that is hard to take back. Resolves to null when the person changes their mind. */
export const useAsk = () => use(Context);

export function AskProvider({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [open, setOpen] = useState<{ question: Question; answer: (answer: Answer) => void } | null>(null);
  const [reason, setReason] = useState('');

  const ask = useCallback((question: Question) => new Promise<Answer>((answer) => {
    setReason('');
    setOpen({ question, answer });
  }), []);
  const finish = (answer: Answer) => {
    open?.answer(answer);
    setOpen(null);
  };
  const question = open?.question;

  return (
    <Context value={useMemo(() => ask, [ask])}>
      {children}
      <Modal visible={Boolean(open)} transparent animationType="fade" onRequestClose={() => finish(null)} statusBarTranslucent>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable accessibilityLabel="Close" onPress={() => finish(null)} style={{ position: 'absolute', inset: 0, backgroundColor: '#020617AA' }} />
          {question ? (
            <Pressable accessible={false} style={{ backgroundColor: theme.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: space.lg, paddingBottom: space.lg + bottom, gap: space.md }}>
              <Text variant="heading">{question.title}</Text>
              {question.text ? <Text color={theme.muted}>{question.text}</Text> : null}
              {question.reason ? <Field label={question.reason} value={reason} onChangeText={setReason} maxLength={300} /> : null}
              <Button label={question.confirm} tone={question.danger ? 'danger' : 'primary'} onPress={() => finish({ reason: reason.trim() })} />
              <Button label="Go back" tone="quiet" onPress={() => finish(null)} />
            </Pressable>
          ) : null}
        </KeyboardAvoidingView>
      </Modal>
    </Context>
  );
}
