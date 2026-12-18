// The content being edited: what was loaded from the server, the working copy, and photos waiting to be uploaded.
// Nothing reaches the site until "Publish": then every changed file goes up in one commit.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, type Change, type Content, type DeployStatus } from './api';
import { base64Of, bytesOf } from './image';

export const FILES = {
  site: 'src/data/site.json', team: 'src/data/team.json', services: 'src/data/services.json', partners: 'src/data/partners.json',
  en: 'src/i18n/en.json', ru: 'src/i18n/ru.json', ky: 'src/i18n/ky.json',
} as const;
export type Key = keyof typeof FILES;
export const KEYS = Object.keys(FILES) as Key[];
const LABELS: Record<Key, string> = { site: 'контакты и настройки', team: 'команда', services: 'услуги', partners: 'партнёры', en: 'тексты (EN)', ru: 'тексты (RU)', ky: 'тексты (KY)' };

const norm = (v: unknown) => JSON.stringify(v, null, 2) + '\n';
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

interface Loaded { data: any; sha: string | null; norm: string }
export interface Upload { base64: string; preview: string; bytes: number }
export type PublishState =
  | { phase: 'idle' }
  | { phase: 'saving'; note: string }
  | { phase: 'deploying'; sha: string; url?: string; since: number; local: boolean }
  | { phase: 'done'; url?: string; local: boolean }
  | { phase: 'failed'; message: string; url?: string }
  | { phase: 'conflict'; paths: string[] };

interface WS {
  ready: boolean;
  mode: string;
  label: string;
  draft: Record<Key, any>;
  images: string[];
  uploads: Record<string, Upload>;
  dirty: Key[];
  publishState: PublishState;
  load: () => Promise<void>;
  update: (k: Key, fn: (d: any) => void) => void;
  addUpload: (repoPath: string, dataUrl: string) => string;
  src: (siteUrl: string) => string;
  discard: () => void;
  publish: () => Promise<void>;
  overwrite: () => Promise<void>;
  takeTheirs: () => Promise<void>;
  dismiss: () => void;
  onAuthLost: (fn: () => void) => void;
}

const Ctx = createContext<WS | null>(null);
export const useWS = () => useContext(Ctx)!;

/** Images referenced anywhere in the content (so only photos still in use get uploaded). */
function referenced(draft: Record<Key, any>) {
  const text = KEYS.map((k) => JSON.stringify(draft[k] ?? {})).join('\n');
  return (p: string) => {
    const site = '/' + p.replace(/^public\//, '');
    const name = p.split('/').pop()!;
    return text.includes(site) || text.includes(`"${name}"`) || text.includes(site.replace(/^\/images\//, ''));
  };
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [base, setBase] = useState<Record<Key, Loaded> | null>(null);
  const [draft, setDraft] = useState<Record<Key, any> | null>(null);
  const [uploads, setUploads] = useState<Record<string, Upload>>({});
  const [recent, setRecent] = useState<Record<string, string>>({});
  const [meta, setMeta] = useState({ mode: '', label: '', images: [] as string[] });
  // The dev server reloads the page after files change: a publish that just finished there is remembered for a moment
  const [publishState, setPublishState] = useState<PublishState>(() => {
    try {
      const t = Number(sessionStorage.getItem('adm-local-published') || 0);
      sessionStorage.removeItem('adm-local-published');
      if (Date.now() - t < 60_000) return { phase: 'done', local: true };
    } catch { /* storage blocked */ }
    return { phase: 'idle' };
  });
  const authLost = useRef<() => void>(() => {});
  const poll = useRef<number | null>(null);

  const fromContent = (c: Content) => {
    const b = {} as Record<Key, Loaded>;
    for (const k of KEYS) {
      const f = c.files[FILES[k]];
      const data = f?.text ? JSON.parse(f.text) : {};
      b[k] = { data, sha: f?.sha ?? null, norm: norm(data) };
    }
    return b;
  };

  const guard = async <T,>(fn: () => Promise<T>): Promise<T> => {
    try { return await fn(); } catch (e) {
      if (e instanceof ApiError && e.status === 401) authLost.current();
      throw e;
    }
  };

  const load = useCallback(async () => {
    const c = await guard(() => api.content());
    const b = fromContent(c);
    setBase(b);
    setDraft(Object.fromEntries(KEYS.map((k) => [k, clone(b[k].data)])) as Record<Key, any>);
    setMeta({ mode: c.mode, label: c.label, images: c.images });
  }, []);

  const dirty = useMemo(() => (base && draft ? KEYS.filter((k) => norm(draft[k]) !== base[k].norm) : []), [base, draft]);

  const update = useCallback((k: Key, fn: (d: any) => void) => {
    setDraft((d) => {
      if (!d) return d;
      const next = clone(d[k]);
      fn(next);
      return { ...d, [k]: next };
    });
  }, []);

  const addUpload = useCallback((repoPath: string, dataUrl: string) => {
    setUploads((u) => ({ ...u, [repoPath]: { base64: base64Of(dataUrl), preview: dataUrl, bytes: bytesOf(dataUrl) } }));
    return '/' + repoPath.replace(/^public\//, '');
  }, []);

  const src = useCallback((siteUrl: string) => {
    if (!siteUrl) return '';
    if (/^(https?:)?\/\//.test(siteUrl) || siteUrl.startsWith('data:')) return siteUrl;
    const repo = 'public' + siteUrl;
    return uploads[repo]?.preview ?? recent[repo] ?? siteUrl;
  }, [uploads, recent]);

  const stopPoll = () => { if (poll.current) { clearTimeout(poll.current); poll.current = null; } };

  const watch = (sha: string, url: string | undefined, local: boolean) => {
    stopPoll();
    const since = Date.now();
    setPublishState({ phase: 'deploying', sha, url, since, local });
    if (local) {
      try { sessionStorage.setItem('adm-local-published', String(Date.now())); } catch { /* storage blocked */ }
      setTimeout(() => setPublishState({ phase: 'done', local: true }), 900);
      return;
    }
    const tick = async () => {
      let st: DeployStatus = { state: 'unknown' };
      try { st = await api.status(sha); } catch { /* keep waiting */ }
      const waited = Date.now() - since;
      if (st.state === 'success') { setPublishState({ phase: 'done', url: st.url, local: false }); return; }
      if (st.state === 'failure') { setPublishState({ phase: 'failed', message: 'Vercel не смог собрать сайт. Изменения сохранены, но на сайте пока старая версия. Откройте журнал сборки или напишите разработчику.', url: st.url }); return; }
      if (st.state === 'unknown' && waited > 100_000) { setPublishState({ phase: 'done', local: false }); return; }
      if (waited > 6 * 60_000) { setPublishState({ phase: 'failed', message: 'Сайт обновляется дольше обычного. Проверьте его через несколько минут.' }); return; }
      poll.current = window.setTimeout(tick, 5000);
    };
    poll.current = window.setTimeout(tick, 6000);
  };

  const doPublish = async (force: boolean) => {
    if (!base || !draft) return;
    const keys = KEYS.filter((k) => norm(draft[k]) !== base[k].norm);
    const inUse = referenced(draft);
    const pending = Object.entries(uploads).filter(([p]) => inUse(p));
    if (!keys.length && !pending.length) return;
    const message = [...new Set(keys.map((k) => LABELS[k]))].join(', ') || 'фотографии';
    // Requests stay under the server's size limit: big batches of photos go up in several commits, the texts last
    const batches: Change[][] = [];
    let cur: Change[] = [], size = 0;
    for (const [p, u] of pending) {
      if (size + u.base64.length > 3_200_000 && cur.length) { batches.push(cur); cur = []; size = 0; }
      cur.push({ path: p, base64: u.base64 }); size += u.base64.length;
    }
    const jsonChanges: Change[] = keys.map((k) => ({ path: FILES[k], text: norm(draft[k]), baseSha: force ? undefined : base[k].sha }));
    if (cur.length && size + jsonChanges.reduce((n, c) => n + (c.text?.length ?? 0), 0) < 3_200_000) cur.push(...jsonChanges);
    else { if (cur.length) batches.push(cur); cur = [...jsonChanges]; }
    if (cur.length) batches.push(cur);

    try {
      let last = { sha: '', url: '' };
      const shas: Record<string, string> = {};
      for (let i = 0; i < batches.length; i++) {
        setPublishState({ phase: 'saving', note: batches.length > 1 ? `Загрузка ${i + 1} из ${batches.length}…` : 'Сохранение…' });
        const r = await guard(() => api.publish(batches[i], message));
        last = { sha: r.sha, url: r.url };
        Object.assign(shas, r.files);
      }
      // What was published becomes the new starting point (with the file versions the server reported)
      setBase(Object.fromEntries(KEYS.map((k) => [k, keys.includes(k) ? { data: clone(draft[k]), sha: shas[FILES[k]] ?? null, norm: norm(draft[k]) } : base[k]])) as Record<Key, Loaded>);
      setRecent((r) => ({ ...r, ...Object.fromEntries(pending.map(([p, u]) => [p, u.preview])) }));
      setUploads({});
      setMeta((m) => ({ ...m, images: [...new Set([...m.images, ...pending.map(([p]) => '/' + p.replace(/^public\//, ''))])] }));
      watch(last.sha, last.url, meta.mode === 'local');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { setPublishState({ phase: 'conflict', paths: e.data.conflicts ?? [] }); return; }
      setPublishState({ phase: 'failed', message: (e as Error).message });
    }
  };

  const value: WS | null = base && draft ? {
    ready: true, mode: meta.mode, label: meta.label, draft, images: meta.images, uploads, dirty, publishState,
    load, update, addUpload, src,
    discard: () => { setDraft(Object.fromEntries(KEYS.map((k) => [k, clone(base[k].data)])) as Record<Key, any>); setUploads({}); },
    publish: () => doPublish(false),
    overwrite: () => doPublish(true),
    takeTheirs: async () => {
      // Reload: files someone else changed take their version, the rest keep this person's edits
      const c = await guard(() => api.content());
      const fresh = fromContent(c);
      const conflicted = publishState.phase === 'conflict' ? publishState.paths : [];
      setBase(fresh);
      setDraft((d) => Object.fromEntries(KEYS.map((k) => [k, conflicted.includes(FILES[k]) || !d ? clone(fresh[k].data) : d[k]])) as Record<Key, any>);
      setPublishState({ phase: 'idle' });
    },
    dismiss: () => { stopPoll(); setPublishState({ phase: 'idle' }); },
    onAuthLost: (fn) => { authLost.current = fn; },
  } : null;

  // Before the first load the provider still renders, with a minimal context
  return <Ctx.Provider value={value ?? ({ ready: false, load, onAuthLost: (fn: () => void) => { authLost.current = fn; } } as unknown as WS)}>{children}</Ctx.Provider>;
}
