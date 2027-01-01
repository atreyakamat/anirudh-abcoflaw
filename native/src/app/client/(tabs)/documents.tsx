import { useGet, useRefresh } from '../../../lib/hooks';
import type { Doc } from '../../../lib/types';
import { Load, Screen, Text } from '../../../ui/core';
import { Documents } from '../../../ui/documents';
import { useTheme } from '../../../ui/theme';

export default function ClientDocuments() {
  const theme = useTheme();
  const query = useGet<{ documents: Doc[] }>('/portal/documents');
  const refresh = useRefresh(query);
  return (
    <Screen inTabs {...refresh}>
      <Text color={theme.muted}>Files you share with the office. PDF, Word, JPG or PNG, up to 10 MB.</Text>
      <Load query={query}>{({ documents }) => <Documents documents={documents} upload={{ path: '/portal/documents/upload' }} />}</Load>
    </Screen>
  );
}
