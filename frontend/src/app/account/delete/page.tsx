import type { Metadata } from 'next';
import { requireUser } from '@/lib/server-api';
import { ROLE } from '@/lib/roles';
import { DeleteForm } from './delete-form';

export const metadata: Metadata = { title: 'Delete account', robots: { index: false } };

/** ACC-12: only travelers can deactivate their own account; staff accounts are managed by an admin. */
export default async function DeleteAccountPage() {
  const user = await requireUser('/account/delete');
  if (user.role !== ROLE.USER) {
    return (
      <section className="panel">
        <h2>Delete account</h2>
        <p className="panel-lead">Staff accounts are managed by an administrator and cannot be deleted here.</p>
      </section>
    );
  }
  return <DeleteForm />;
}
