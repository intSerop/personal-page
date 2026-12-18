// Talking to /api/admin/*. Every request carries the header the server expects from this page.
export class ApiError extends Error {
  constructor(message: string, public status: number, public data: any = {}) { super(message); }
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/admin/${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers: { 'x-mm-admin': '1', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || (res.status === 404 ? 'Админ-панель недоступна на этом сервере.' : `Ошибка ${res.status}`), res.status, data);
  return data as T;
}

export interface Session { authenticated: boolean; configured: boolean; mode: 'github' | 'local' | 'unconfigured'; label: string; localHint?: boolean; setup?: string[]; error?: string }
export interface FileState { text: string | null; sha: string | null }
export interface Content { head: string; files: Record<string, FileState>; images: string[]; mode: string; label: string; branch: string }
export interface Change { path: string; text?: string; base64?: string; baseSha?: string | null }
export interface PublishResult { sha: string; url: string; files: Record<string, string> }
export interface DeployStatus { state: 'pending' | 'success' | 'failure' | 'unknown'; url?: string; detail?: string }

export const api = {
  session: () => call<Session>('session/'),
  login: (password: string) => call<{ ok: true }>('login/', { method: 'POST', body: { password } }),
  logout: () => call<{ ok: true }>('logout/', { method: 'POST', body: {} }),
  content: () => call<Content>('content/'),
  publish: (files: Change[], message: string) => call<PublishResult>('publish/', { method: 'POST', body: { files, message } }),
  status: (sha: string) => call<DeployStatus>(`status/?sha=${encodeURIComponent(sha)}`),
  imageUrl: (sitePath: string) => `/api/admin/image/?path=${encodeURIComponent(sitePath)}`,
};
