// P6: blog types and API helpers (BLG-01..BLG-13). Shapes match backend/src/posts/posts.service.ts.
import { api } from '@/lib/api';

export type PostStatus = 'draft' | 'published';

export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  message?: string;
}

export interface PostAuthor {
  id: string;
  name: string;
}

export interface PostCard {
  id: string;
  title: string;
  excerpt: string;
  tags: string[];
  images?: string[];
  createdAt: string;
  author: PostAuthor | null;
  likeCount: number;
  commentCount: number;
}

export interface PostComment {
  id: string;
  content: string;
  hidden?: boolean;
  createdAt: string;
  updatedAt: string;
  author: PostAuthor;
}

export interface ItinerarySummary {
  id: string;
  title: string;
  countryCodes: string[] | null;
  startDate: string;
  durationDays: number;
}

export interface PostPage {
  id: string;
  title: string;
  body: string;
  status: PostStatus;
  tags: string[];
  images: string[];
  author: PostAuthor;
  createdAt: string;
  updatedAt: string;
  likeCount: number;
  /** BLG-06: true when the signed-in user already liked the post */
  likedByMe?: boolean;
  commentCount: number;
  hidden?: boolean;
  comments: PostComment[];
  commentsPage: number;
  commentsLimit: number;
  itinerary?: ItinerarySummary;
}

export interface MyPost {
  id: string;
  title: string;
  status: PostStatus;
  date: string;
  likeCount: number;
  commentCount: number;
}

export interface OwnedPost {
  id: string;
  authorId: string;
  title: string;
  body: string;
  status: PostStatus;
  tags: string[];
  images: string[];
  itineraryId?: string;
}

export interface AuthorPage {
  author: PostAuthor & { joinedAt: string };
  posts: Paginated<PostCard>;
  itineraries: Paginated<ItinerarySummary>;
}

export interface MyItinerary {
  _id?: string;
  id?: string;
  title: string;
  visibility?: 'private' | 'public';
}

export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 30;
export const MAX_COMMENT_LENGTH = 500;
export const MAX_IMAGES = 5;

function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export const blogApi = {
  browse: (page: number, tag?: string) =>
    api<Paginated<PostCard>>(`/posts${query({ page, limit: 9, tag })}`),
  search: (keyword: string, page: number, tag?: string) =>
    api<Paginated<PostCard>>(`/posts/search${query({ keyword, page, limit: 9, tag })}`),
  post: (id: string, commentsPage = 1) =>
    api<PostPage>(`/posts/${id}${query({ page: commentsPage, limit: 20 })}`),
  author: (id: string, page = 1) =>
    api<AuthorPage>(`/posts/authors/${id}${query({ page, limit: 9 })}`),
  mine: (page: number, status?: PostStatus) =>
    api<Paginated<MyPost>>(`/posts/mine${query({ page, limit: 20, status })}`),
  create: (body: { title: string; body: string; status: PostStatus; tags: string[] }) =>
    api<OwnedPost>('/posts', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<{ title: string; body: string; status: PostStatus; tags: string[] }>) =>
    api<OwnedPost>(`/posts/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: string) => api(`/posts/${id}`, { method: 'DELETE' }),
  like: (id: string) => api<{ liked: boolean; likeCount: number }>(`/posts/${id}/like`, { method: 'PUT' }),
  unlike: (id: string) => api<{ liked: boolean; likeCount: number }>(`/posts/${id}/like`, { method: 'DELETE' }),
  comment: (id: string, content: string) =>
    api<PostComment>(`/posts/${id}/comments`, { method: 'POST', body: JSON.stringify({ content }) }),
  editComment: (id: string, commentId: string, content: string) =>
    api<{ content: string; updatedAt: string }>(`/posts/${id}/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
  deleteComment: (id: string, commentId: string) =>
    api(`/posts/${id}/comments/${commentId}`, { method: 'DELETE' }),
  report: (targetType: 'post' | 'comment', targetId: string, reason: string) =>
    api('/reports', { method: 'POST', body: JSON.stringify({ targetType, targetId, reason }) }),
  uploadImage: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api<{ id: string; url: string; images: string[] }>(`/posts/${id}/images`, { method: 'POST', body: form });
  },
  removeImage: (id: string, imageId: string) =>
    api<{ images: string[] }>(`/posts/${id}/images/${imageId}`, { method: 'DELETE' }),
  attachItinerary: (id: string, itineraryId: string) =>
    api(`/posts/${id}/itinerary`, { method: 'PATCH', body: JSON.stringify({ itineraryId }) }),
  detachItinerary: (id: string) => api(`/posts/${id}/itinerary`, { method: 'DELETE' }),
  /** The itinerary list is capped at 10 per page (GEN-05), so collect a few pages for the picker. */
  myItineraries: async () => {
    const all: MyItinerary[] = [];
    for (let page = 1; page <= 5; page += 1) {
      const result = await api<Paginated<MyItinerary>>(`/itineraries?page=${page}&limit=10`);
      all.push(...result.data);
      if (all.length >= result.total || result.data.length === 0) break;
    }
    return all;
  },
};

/** Splits "cairo, History , food" into normalized tags and reports rule violations (BLG-08). */
export function parseTags(input: string): { tags: string[]; error: string } {
  const tags = [...new Set(input.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
  if (tags.length > MAX_TAGS) return { tags, error: `Use at most ${MAX_TAGS} tags.` };
  const long = tags.find((tag) => tag.length > MAX_TAG_LENGTH);
  if (long) return { tags, error: `Tags can be at most ${MAX_TAG_LENGTH} characters ("${long.slice(0, 12)}…").` };
  return { tags, error: '' };
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function itineraryIdOf(itinerary: MyItinerary) {
  return itinerary.id ?? itinerary._id ?? '';
}
