const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000';
const KEY = 'foldsnap_tokens';
export const getTokens = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
export const setTokens = (t: unknown) => localStorage.setItem(KEY, JSON.stringify(t));

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const t = getTokens();
  const r = await fetch(`${BASE}${path}`, { ...init, headers: { ...(t?.access_token ? { Authorization: `Bearer ${t.access_token}` } : {}), ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...init.headers } });
  if (!r.ok) throw new Error((await r.text().catch(() => r.statusText)) || r.statusText);
  return r.json() as Promise<T>;
}
export const api = {
  base: BASE,
  register: (email: string, password: string, name = '') => req('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name }) }),
  login: (email: string, password: string) => req('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => req<any>('/auth/me'),
  uploadSelfie: (blob: Blob, filter: string, gesture: string) => {
    const fd = new FormData(); fd.append('file', blob, 'selfie.jpg'); fd.append('filter_name', filter); fd.append('gesture_used', gesture);
    return req<any>('/selfies', { method: 'POST', body: fd });
  },
  listSelfies: (favourite?: boolean, page = 1) => req<any>(`/selfies?page=${page}&page_size=30${favourite ? '&favourite=true' : ''}`),
  deleteSelfie: (id: string) => req<any>(`/selfies/${id}`, { method: 'DELETE' }),
  setFavourite: (id: string, v: boolean) => req<any>(`/selfies/${id}/favourite`, { method: 'PATCH', body: JSON.stringify({ favourite: v }) }),
  enhance: (id: string, ops: string[]) => req<any>(`/selfies/${id}/enhance`, { method: 'POST', body: JSON.stringify({ operations: ops }) }),
  share: (id: string) => req<any>(`/selfies/${id}/share`, { method: 'POST' }),
  postSamples: (samples: { label: string; landmarks: number[] }[]) => req<any>('/gestures/samples', { method: 'POST', body: JSON.stringify({ samples }) }),
  train: () => req<any>('/gestures/train', { method: 'POST' }),
  gestureStats: () => req<any>('/gestures/stats'),
  postEvent: (type: string, meta: Record<string, unknown> = {}) => req<any>('/events', { method: 'POST', body: JSON.stringify({ type, meta }) }).catch(() => null),
  analytics: () => req<any>('/analytics/summary'),
  getSettings: () => req<any>('/settings'),
  putSettings: (s: Record<string, unknown>) => req<any>('/settings', { method: 'PUT', body: JSON.stringify(s) }),
  deleteAllData: () => req<any>('/users/me/data', { method: 'DELETE' }),
};

const LOCAL_KEY = 'foldsnap_gallery_local';
export const localGallery = {
  all(): any[] { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch { return []; } },
  add(s: any) { const a = [s, ...this.all()]; localStorage.setItem(LOCAL_KEY, JSON.stringify(a)); },
  remove(id: string) { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.all().filter((x: any) => x.id !== id))); },
  toggleFav(id: string) { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.all().map((x: any) => x.id === id ? { ...x, favourite: !x.favourite } : x))); },
};
