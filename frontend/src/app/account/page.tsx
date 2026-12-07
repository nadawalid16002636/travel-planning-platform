import type { Metadata } from 'next';
import { requireUser, serverApi } from '@/lib/server-api';
import type { User } from '@/lib/hotel-types';
import { ROLE_LABEL } from '@/lib/roles';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

interface Currency {
  _id: string;
}

/** ACC-09: Dynamic SSR — private data loaded on the server with the user's session cookie. */
export default async function AccountPage() {
  await requireUser('/account');
  const [profile, currencies] = await Promise.all([
    serverApi<User>('/users/me'),
    serverApi<{ data: Currency[] }>('/reference/currencies?limit=100').catch(() => ({ data: [] as Currency[] })),
  ]);

  return (
    <>
      <section className="panel">
        <p className="eyebrow">{ROLE_LABEL[profile.role] ?? profile.role}</p>
        <h2>{profile.name}</h2>
        <p className="panel-lead">
          {profile.email}
          {profile.createdAt ? ` · member since ${new Date(profile.createdAt).toLocaleDateString()}` : ''}
        </p>
      </section>
      <ProfileForm user={profile} currencies={currencies.data.map((c) => c._id)} />
    </>
  );
}
