import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api';
import type { Page, ProviderRow } from '../../types';
import { ModeratorForm } from './moderator-form';

export const metadata: Metadata = { title: 'Create moderator', robots: { index: false } };

/** ACC-13: a moderator account is linked to exactly one existing airline or hotel. */
export default async function NewModeratorPage() {
  const [airlines, hotels] = await Promise.all([
    serverApi<Page<ProviderRow>>('/admin/providers?type=airline&limit=100'),
    serverApi<Page<ProviderRow>>('/admin/providers?type=hotel&limit=100'),
  ]);
  return (
    <>
      <p className="eyebrow">Administrator</p>
      <h1 className="console-title">Create a moderator</h1>
      <p className="panel-lead">
        The moderator manages exactly one airline or hotel and must change the initial password at first sign-in.
      </p>
      <ModeratorForm airlines={airlines.data} hotels={hotels.data} />
    </>
  );
}
