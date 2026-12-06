'use client';

// BLG-01 create (draft or publish), BLG-04 edit, BLG-08 tags, BLG-10 images, BLG-13 attach an itinerary.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { errorMessage } from '@/lib/api';
import {
  blogApi,
  itineraryIdOf,
  MAX_IMAGES,
  MAX_TAGS,
  parseTags,
  type ItinerarySummary,
  type MyItinerary,
  type PostStatus,
} from '@/lib/blog';

export interface EditorInitial {
  id?: string;
  title: string;
  body: string;
  tags: string[];
  status: PostStatus;
  images: string[];
  itinerary?: ItinerarySummary;
}

export function PostEditor({ initial }: { initial: EditorInitial }) {
  const router = useRouter();
  const isNew = !initial.id;
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [tagText, setTagText] = useState(initial.tags.join(', '));
  const [saving, setSaving] = useState<PostStatus | null>(null);
  const [error, setError] = useState('');
  const { tags, error: tagError } = parseTags(tagText);

  async function save(event: FormEvent, status: PostStatus) {
    event.preventDefault();
    setError('');
    if (!title.trim()) return setError('Give your post a title.');
    if (!body.trim()) return setError('Write something in the post.');
    if (tagError) return setError(tagError);
    setSaving(status);
    try {
      const payload = { title: title.trim(), body: body.trim(), tags, status };
      const post = initial.id ? await blogApi.update(initial.id, payload) : await blogApi.create(payload);
      router.push(`/blog/${post.id}`);
    } catch (cause) {
      setError(errorMessage(cause));
      setSaving(null);
    }
  }

  return (
    <div className="blog-editor">
      <form className="content-card blog-editor-form" onSubmit={(event) => save(event, 'published')}>
        <label className="control-label" htmlFor="post-title">
          Title
        </label>
        <input
          id="post-title"
          className="text-input"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Three days in Cairo"
        />

        <label className="control-label" htmlFor="post-body">
          Story
        </label>
        <textarea
          id="post-body"
          className="text-area blog-editor-body"
          rows={14}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Where did you go, what did you love, what would you skip?"
        />

        <label className="control-label" htmlFor="post-tags">
          Tags <span className="blog-muted">(comma separated, up to {MAX_TAGS})</span>
        </label>
        <input
          id="post-tags"
          className="text-input"
          value={tagText}
          onChange={(event) => setTagText(event.target.value)}
          placeholder="cairo, history, food"
        />
        {tags.length > 0 && (
          <div className="blog-tags">
            {tags.map((tag) => (
              <span className="blog-tag" key={tag}>
                #{tag}
              </span>
            ))}
          </div>
        )}
        {tagError && <p className="form-note form-note-error">{tagError}</p>}

        {error && (
          <p className="form-note form-note-error" role="alert">
            {error}
          </p>
        )}

        <div className="blog-form-row">
          <Link className="button-link" href={initial.id ? `/blog/${initial.id}` : '/blog/mine'}>
            Cancel
          </Link>
          <div className="blog-header-actions">
            <button
              className="button button-outline"
              type="button"
              disabled={!!saving}
              onClick={(event) => save(event, 'draft')}
            >
              {saving === 'draft' ? 'Saving…' : initial.status === 'published' && !isNew ? 'Unpublish (save as draft)' : 'Save draft'}
            </button>
            <button className="button button-dark" type="submit" disabled={!!saving}>
              {saving === 'published' ? 'Publishing…' : initial.status === 'published' && !isNew ? 'Save changes' : 'Publish'}
            </button>
          </div>
        </div>
      </form>

      {initial.id ? (
        <>
          <ImagesPanel postId={initial.id} initialImages={initial.images} />
          <ItineraryPanel postId={initial.id} initial={initial.itinerary} />
        </>
      ) : (
        <p className="blog-muted">Save the post first, then edit it to add images or attach an itinerary.</p>
      )}
    </div>
  );
}

function ImagesPanel({ postId, initialImages }: { postId: string; initialImages: string[] }) {
  const [images, setImages] = useState(initialImages);
  // Upload ids are only known for images added in this session (the post page lists URLs only).
  const [uploadIds, setUploadIds] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function upload(file: File | undefined) {
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setError('Only JPG and PNG images are accepted.');
    if (file.size > 5 * 1024 * 1024) return setError('Images can be at most 5 MB.');
    setBusy(true);
    try {
      const result = await blogApi.uploadImage(postId, file);
      setImages(result.images);
      setUploadIds((ids) => ({ ...ids, [result.url]: result.id }));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function remove(url: string) {
    const imageId = uploadIds[url];
    if (!imageId || !window.confirm('Remove this image?')) return;
    try {
      const result = await blogApi.removeImage(postId, imageId);
      setImages(result.images);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <section className="content-card blog-panel">
      <h2>Images</h2>
      <p className="blog-muted">
        JPG or PNG, up to 5 MB each, at most {MAX_IMAGES} per post.
      </p>
      {images.length > 0 && (
        <div className="blog-image-grid">
          {images.map((url) => (
            <figure key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" />
              {uploadIds[url] && (
                <button className="button-link blog-danger" onClick={() => remove(url)}>
                  Remove
                </button>
              )}
            </figure>
          ))}
        </div>
      )}
      {images.length < MAX_IMAGES && (
        <label className="button button-outline button-small blog-upload">
          {busy ? 'Uploading…' : 'Add image'}
          <input
            type="file"
            accept="image/jpeg,image/png"
            hidden
            disabled={busy}
            onChange={(event) => {
              void upload(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
      )}
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function ItineraryPanel({ postId, initial }: { postId: string; initial?: ItinerarySummary }) {
  const [attached, setAttached] = useState<{ id: string; title: string } | null>(
    initial ? { id: initial.id, title: initial.title } : null,
  );
  const [options, setOptions] = useState<MyItinerary[] | null>(null);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    blogApi
      .myItineraries()
      .then(setOptions)
      .catch((cause: unknown) => setError(errorMessage(cause)));
  }, []);

  async function attach() {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await blogApi.attachItinerary(postId, selected);
      const chosen = options?.find((item) => itineraryIdOf(item) === selected);
      setAttached({ id: selected, title: chosen?.title ?? 'Itinerary' });
      setSelected('');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function detach() {
    setBusy(true);
    setError('');
    try {
      await blogApi.detachItinerary(postId);
      setAttached(null);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="content-card blog-panel">
      <h2>Attached itinerary</h2>
      <p className="blog-muted">Readers only see it while the itinerary is public.</p>
      {attached ? (
        <div className="blog-form-row">
          <strong>{attached.title}</strong>
          <button className="button button-outline button-small" disabled={busy} onClick={detach}>
            Detach
          </button>
        </div>
      ) : options === null ? (
        <p className="blog-muted">Loading your itineraries…</p>
      ) : options.length === 0 ? (
        <p className="blog-muted">You don’t have any itineraries yet.</p>
      ) : (
        <div className="blog-form-row">
          <select className="select-input" value={selected} onChange={(event) => setSelected(event.target.value)}>
            <option value="">Choose one of your itineraries</option>
            {options.map((item) => (
              <option key={itineraryIdOf(item)} value={itineraryIdOf(item)}>
                {item.title}
                {item.visibility === 'private' ? ' (private)' : ''}
              </option>
            ))}
          </select>
          <button className="button button-dark button-small" disabled={busy || !selected} onClick={attach}>
            Attach
          </button>
        </div>
      )}
      {error && (
        <p className="form-note form-note-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
