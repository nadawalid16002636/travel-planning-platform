'use client';

// BLG-01: write a new post and save it as a draft or publish it.
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/components/app-shell';
import { PostEditor } from '../post-editor';
import '../blog.css';

export default function NewPostPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) router.replace('/login?next=%2Fblog%2Fnew');
  }, [loading, user, router]);

  if (loading || !user) return <main className="page-width page-pad loading-state">Checking your account…</main>;

  return (
    <main className="page-width page-pad">
      <p className="eyebrow">New post</p>
      <h1 className="page-heading">Share a trip.</h1>
      <PostEditor initial={{ title: '', body: '', tags: [], status: 'draft', images: [] }} />
    </main>
  );
}
