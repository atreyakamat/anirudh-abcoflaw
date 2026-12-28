import { useState } from 'react';
import { can } from '../../lib/flow';
import { useGet, useRefresh } from '../../lib/hooks';
import type { Doc } from '../../lib/types';
import { useSession } from '../../state/session';
import { Field, Load, Screen } from '../../ui/core';
import { Documents } from '../../ui/documents';

export default function AllDocuments() {
  const { user } = useSession();
  const [search, setSearch] = useState('');
  const query = useGet<Doc[]>('/documents');
  const refresh = useRefresh(query);
  return (
    <Screen {...refresh}>
      <Field label="Find a file" value={search} onChangeText={setSearch} autoCorrect={false} />
      <Load query={query}>
        {(all) => (
          <Documents
            documents={all.filter((doc) => doc.originalName.toLowerCase().includes(search.trim().toLowerCase()))} canDelete={can(user?.role, 'deleteDocuments')}
            empty={search ? 'No file has that name.' : 'No files yet. Add them from a consultation or a client.'}
          />
        )}
      </Load>
    </Screen>
  );
}
