import { SERVER_URL } from './config';
import { useStore } from './store';
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = useStore.getState().token;
  let r: Response;
  try {
    r = await fetch(SERVER_URL + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error('Can’t reach the server. Check your connection.'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && token && !['/login', '/account/delete'].some((x) => path.startsWith(x))) useStore.getState().logout();
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
}
