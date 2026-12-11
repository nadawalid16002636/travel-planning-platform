import type { Metadata } from 'next';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a free Tripwise account to book flights and stays, plan itineraries and share trips.',
};

/** ACC-01: static page; the form itself is a Client Component. */
export default function RegisterPage() {
  return (
    <main className="login-wrap">
      <section className="login-card">
        <p className="eyebrow">Join Tripwise</p>
        <h1>Create an account</h1>
        <p>Book flights and stays, plan itineraries and share your trips.</p>
        <RegisterForm />
      </section>
    </main>
  );
}
