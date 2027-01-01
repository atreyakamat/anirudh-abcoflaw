import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { FileText, Trash2, Upload } from 'lucide-react-native';
import { fileSize, when } from '../lib/format';
import { openDocument, pickFile } from '../lib/files';
import { useSend } from '../lib/hooks';
import type { Doc } from '../lib/types';
import { useSession } from '../state/session';
import { useAsk } from './ask';
import { Button, IconButton, List, Notice, Row, Text } from './core';
import { space, useTheme } from './theme';

interface Props {
  documents: Doc[];
  /** Where a new file goes. Leave out to hide the upload button. */
  upload?: { path: string; query?: Record<string, string | undefined> };
  canDelete?: boolean;
  empty?: string;
}

export function Documents({ documents, upload, canDelete, empty = 'No files yet.' }: Props) {
  const theme = useTheme();
  const ask = useAsk();
  const { isDemo } = useSession();
  const send = useSend();
  const [opening, setOpening] = useState('');
  const [problem, setProblem] = useState('');

  const attempt = async (work: () => Promise<unknown>) => {
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const open = (doc: Doc) => attempt(async () => {
    setOpening(doc.id);
    await openDocument(doc, isDemo).finally(() => setOpening(''));
  });
  const add = () => attempt(async () => {
    const file = await pickFile();
    if (file && upload) await send.mutateAsync({ ...upload, file });
  });
  const remove = (doc: Doc) => attempt(async () => {
    if (await ask({ title: `Delete ${doc.originalName}?`, text: 'It disappears for the office and for the client.', confirm: 'Delete the file', danger: true })) {
      await send.mutateAsync({ path: `/documents/${doc.id}`, method: 'DELETE' });
    }
  });

  return (
    <View style={{ gap: space.sm }}>
      {problem ? <Notice text={problem} /> : null}
      {documents.length ? (
        <List>
          {documents.map((doc) => (
            <Row
              key={doc.id} icon={FileText} title={doc.originalName} subtitle={`${fileSize(doc.fileSize)}, ${when(doc.uploadedAt)}`} onPress={() => void open(doc)}
              right={opening === doc.id ? <ActivityIndicator color={theme.gold} /> : undefined}
              aside={canDelete ? <IconButton icon={Trash2} label={`Delete ${doc.originalName}`} onPress={() => void remove(doc)} /> : undefined}
            />
          ))}
        </List>
      ) : <Text color={theme.muted}>{empty}</Text>}
      {upload ? <Button label="Add a file" icon={Upload} tone="quiet" busy={send.isPending} onPress={() => void add()} /> : null}
    </View>
  );
}
