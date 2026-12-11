import type { Metadata } from 'next';
import { requireUser } from '@/lib/server-api';
import { PasswordForm } from './password-form';

export const metadata: Metadata = { title: 'Change password', robots: { index: false } };

/** ACC-08, and the forced change after an admin reset or a new moderator account (ACC-07a, ACC-13). */
export default async function PasswordPage() {
  const user = await requireUser('/account/password');
  return <PasswordForm forced={!!user.mustChangePassword} />;
}
