'use client';

// BLG-02 post page, BLG-04 owner edit/delete, BLG-05 comments, BLG-06 likes, BLG-07 own comments,
// BLG-13 attached itinerary, GEN-09 report, ACC-10 login required for actions.
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/app-shell';
import { ApiError, errorMessage } from '@/lib/api';
import { blogApi, formatDate, MAX_COMMENT_LENGTH, type PostComment, type PostPage } from '@/lib/blog';

/**
 * Interactive part of the post page (Client Component): likes, comments, reporting and owner actions.
 * The page server-renders the published post (ISR) and passes it in as `initialPost`; after the
 * session is known the post is loaded again, so authors also see their drafts and hidden posts.
 */
export function PostView({ initialPost }: { initialPost: PostPage | null }) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [post, setPost] = useState<PostPage | null>(initialPost);
  const [comments, setComments] = useState<PostComment[]>(initialPost?.comments ?? []);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(initialPost?.likeCount ?? 0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const load = useCallback(() => {
    blogApi
      .post(id)
      .then((data) => {
        setError('');
        setPost(data);
        setComments(data.comments);
        setLikeCount(data.likeCount);
        setLiked(!!data.likedByMe);
      })
      .catch((cause: unknown) => {
        if (cause instanceof ApiError && cause.status === 404) setNotFound(true);
        else setError(errorMessage(cause));
      });
  }, [id]);

  // Reload once the session is known so authors can see their own drafts.
  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const loginHref = `/login?next=${encodeURIComponent(`/blog/${id}`)}`;
  const isOwner = !!user && !!post && user.id === post.author.id;

  async function toggleLike() {
    if (!user) return router.push(loginHref);
    setActionError('');
    try {
      const result = liked ? await blogApi.unlike(id) : await blogApi.like(id);
      setLiked(result.liked);
      setLikeCount(result.likeCount);
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  }

  async function deletePost() {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    setBusy(true);
    try {
      await blogApi.remove(id);
      router.push('/blog/mine');
    } catch (cause) {
      setActionError(errorMessage(cause));
      setBusy(false);
    }
  }

  async function loadMoreComments() {
    if (!post) return;
    const nextPage = Math.floor(comments.length / post.commentsLimit) + 1;
    try {
      const data = await blogApi.post(id, nextPage);
      setComments((current) => [...current, ...data.comments.filter((c) => !current.some((x) => x.id === c.id))]);
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  }

  if (notFound) {
    return (
      <main className="page-width page-pad empty-state">
        <h1>Post not found</h1>
        <p>It may be a draft, hidden, or deleted.</p>
        <Link className="button button-dark" href="/blog">
          Back to the blog
        </Link>
      </main>
    );
  }
  if (error) {
    return (
      <main className="page-width page-pad error-state" role="alert">
        Couldn’t load this post: {error}
      </main>
    );
  }
  if (!post) return <main className="page-width page-pad loading-state">Loading the story…</main>;

  const commentTotal = post.commentCount;

  return (
    <main className="page-width page-pad blog-post">
      <Link className="section-link" href="/blog">
        ← All stories
      </Link>

      {post.status === 'draft' && <div className="blog-banner">Draft: only you can see this post.</div>}
      {post.hidden && <div className="blog-banner blog-banner-danger">Hidden by a moderator: only you and admins can see it.</div>}

      <header className="blog-post-header">
        <h1 className="page-heading">{post.title}</h1>
        <p className="blog-meta">
          By <Link href={`/blog/authors/${post.author.id}`}>{post.author.name}</Link> · {formatDate(post.createdAt)}
          {post.updatedAt !== post.createdAt && ` · edited ${formatDate(post.updatedAt)}`}
        </p>
        {post.tags.length > 0 && (
          <div className="blog-tags">
            {post.tags.map((tag) => (
              <Link className="blog-tag" key={tag} href={`/blog?tag=${encodeURIComponent(tag)}`}>
                #{tag}
              </Link>
            ))}
          </div>
        )}
        {isOwner && (
          <div className="blog-owner-actions">
            <Link className="button button-outline button-small" href={`/blog/${id}/edit`}>
              Edit post
            </Link>
            <button className="button button-outline button-small blog-danger" disabled={busy} onClick={deletePost}>
              Delete
            </button>
          </div>
        )}
      </header>

      {post.images.length > 0 && (
        <div className="blog-images">
          {post.images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" />
          ))}
        </div>
      )}

      <div className="blog-body">{post.body}</div>

      {post.itinerary && (
        <aside className="blog-itinerary content-card">
          <p className="eyebrow">Attached itinerary</p>
          <h3>{post.itinerary.title}</h3>
          <p>
            {post.itinerary.durationDays} {post.itinerary.durationDays === 1 ? 'day' : 'days'} · starts{' '}
            {formatDate(post.itinerary.startDate)}
            {post.itinerary.countryCodes?.length ? ` · ${post.itinerary.countryCodes.join(', ')}` : ''}
          </p>
        </aside>
      )}

      <div className="blog-actions-row">
        {post.status === 'published' && (
          <button className={`button button-small ${liked ? 'button-dark' : 'button-outline'}`} onClick={toggleLike}>
            {liked ? '♥ Liked' : '♡ Like'} · {likeCount}
          </button>
        )}
        {post.status === 'published' && !isOwner && <ReportButton targetType="post" targetId={id} loginHref={loginHref} />}
      </div>
      {actionError && (
        <p className="form-note form-note-error" role="alert">
          {actionError}
        </p>
      )}

      {post.status === 'published' && (
        <section className="blog-comments">
          <h2>Comments ({commentTotal})</h2>
          {comments.length === 0 && <p className="blog-muted">No comments yet.</p>}
          <ul>
            {comments.map((comment) => (
              <CommentItem
                key={comment.id}
                postId={id}
                comment={comment}
                canEdit={!!user && user.id === comment.author.id}
                canReport={!!user && user.id !== comment.author.id}
                loginHref={loginHref}
                onChange={(updated) =>
                  setComments((list) => list.map((item) => (item.id === updated.id ? updated : item)))
                }
                onDelete={() => {
                  setComments((list) => list.filter((item) => item.id !== comment.id));
                  setPost((current) => current && { ...current, commentCount: current.commentCount - 1 });
                }}
              />
            ))}
          </ul>
          {comments.length < commentTotal && (
            <button className="button button-outline button-small" onClick={loadMoreComments}>
              Show more comments
            </button>
          )}
          {user ? (
            <CommentForm
              postId={id}
              onAdded={(comment) => {
                setComments((list) => [...list, comment]);
                setPost((current) => current && { ...current, commentCount: current.commentCount + 1 });
              }}
            />
          ) : (
            <p className="blog-muted">
              <Link href={loginHref}>Sign in</Link> to like, comment or report.
            </p>
          )}
        </section>
      )}
    </main>
  );
}

function CommentForm({ postId, onAdded }: { postId: string; onAdded: (comment: PostComment) => void }) {
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const trimmed = content.trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!trimmed) return setError('Write something first.');
    if (trimmed.length > MAX_COMMENT_LENGTH) return setError(`Comments can be at most ${MAX_COMMENT_LENGTH} characters.`);
    setSaving(true);
    setError('');
    try {
      onAdded(await blogApi.comment(postId, trimmed));
      setContent('');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="blog-comment-form" onSubmit={submit}>
      <label className="control-label" htmlFor="new-comment">
        Add a comment
      </label>
      <textarea
        id="new-comment"
        className="text-area"
        rows={3}
        value={content}
        maxLength={MAX_COMMENT_LENGTH}
        onChange={(event) => setContent(event.target.value)}
      />
      <div className="blog-form-row">
        <span className="blog-muted">
          {content.length}/{MAX_COMMENT_LENGTH}
        </span>
        <button className="button button-dark button-small" disabled={saving || !trimmed} type="submit">
          {saving ? 'Posting…' : 'Post comment'}
        </button>
      </div>
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function CommentItem({
  postId,
  comment,
  canEdit,
  canReport,
  loginHref,
  onChange,
  onDelete,
}: {
  postId: string;
  comment: PostComment;
  canEdit: boolean;
  canReport: boolean;
  loginHref: string;
  onChange: (comment: PostComment) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.content);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    const content = draft.trim();
    if (!content) return setError('A comment can’t be empty.');
    if (content.length > MAX_COMMENT_LENGTH) return setError(`At most ${MAX_COMMENT_LENGTH} characters.`);
    setSaving(true);
    setError('');
    try {
      const result = await blogApi.editComment(postId, comment.id, content);
      onChange({ ...comment, content: result.content, updatedAt: result.updatedAt });
      setEditing(false);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await blogApi.deleteComment(postId, comment.id);
      onDelete();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <li className="blog-comment">
      <p className="blog-meta">
        <strong>{comment.author.name}</strong> · {formatDate(comment.createdAt)}
        {comment.updatedAt !== comment.createdAt && ' · edited'}
        {comment.hidden && ' · hidden by a moderator'}
      </p>
      {editing ? (
        <>
          <textarea
            className="text-area"
            rows={3}
            value={draft}
            maxLength={MAX_COMMENT_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="blog-form-row">
            <button className="button button-outline button-small" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button className="button button-dark button-small" disabled={saving} onClick={save}>
              Save
            </button>
          </div>
        </>
      ) : (
        <p className="blog-comment-text">{comment.content}</p>
      )}
      {!editing && (
        <div className="blog-comment-actions">
          {canEdit && (
            <>
              <button className="button-link" onClick={() => setEditing(true)}>
                Edit
              </button>
              <button className="button-link blog-danger" onClick={remove}>
                Delete
              </button>
            </>
          )}
          {canReport && <ReportButton targetType="comment" targetId={comment.id} loginHref={loginHref} compact />}
        </div>
      )}
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

function ReportButton({
  targetType,
  targetId,
  loginHref,
  compact = false,
}: {
  targetType: 'post' | 'comment';
  targetId: string;
  loginHref: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!reason.trim()) return setError('Tell us what’s wrong.');
    setState('sending');
    setError('');
    try {
      await blogApi.report(targetType, targetId, reason.trim());
      setState('done');
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 409 ? 'You already reported this.' : errorMessage(cause));
      setState('idle');
    }
  }

  if (state === 'done') return <span className="blog-muted">Reported. Thanks.</span>;
  if (!open) {
    return (
      <button
        className={compact ? 'button-link' : 'button button-outline button-small'}
        onClick={() => (user ? setOpen(true) : router.push(loginHref))}
      >
        Report
      </button>
    );
  }
  return (
    <form className="blog-report" onSubmit={send}>
      <input
        className="text-input"
        value={reason}
        maxLength={500}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Reason for reporting"
        aria-label="Reason for reporting"
        autoFocus
      />
      <button className="button button-dark button-small" disabled={state === 'sending'} type="submit">
        Send
      </button>
      <button className="button-link" type="button" onClick={() => setOpen(false)}>
        Cancel
      </button>
      {error && (
        <span className="form-note form-note-error" role="alert">
          {error}
        </span>
      )}
    </form>
  );
}
