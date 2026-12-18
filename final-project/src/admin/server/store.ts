// Where the content lives. Online, the GitHub repository: every publish is one commit on the live branch, and Vercel
// rebuilds the site from it. Locally (npm run dev without a token), the files on this computer.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CONTENT_FILES, isListedImage, type CheckedChange } from './files';
import { env, repoConfig } from './env';

export interface FileState { text: string | null; sha: string | null }
export interface PublishResult { sha: string; url: string; files: Record<string, string> }
export type DeployState = 'pending' | 'success' | 'failure' | 'unknown';
export interface DeployStatus { state: DeployState; url?: string; detail?: string }

export interface Store {
  mode: 'github' | 'local';
  label: string;
  readAll(): Promise<{ head: string; files: Record<string, FileState> }>;
  listImages(): Promise<string[]>;
  readImage(p: string): Promise<Uint8Array | null>;
  publish(changes: CheckedChange[], message: string): Promise<PublishResult>;
  status(sha: string): Promise<DeployStatus>;
}

export class ConflictError extends Error {
  constructor(public paths: string[]) { super('Файлы изменились, пока вы работали.'); }
}
export class UpstreamError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

// ---------- GitHub ----------
class GitHubStore implements Store {
  mode = 'github' as const;
  private token = env('GITHUB_TOKEN');
  private cfg = repoConfig();
  label = `${this.cfg.repo} · ${this.cfg.branch}`;

  private async gh<T = any>(p: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const api = env('GITHUB_API_URL') || 'https://api.github.com';
    const res = await fetch(`${api}/repos/${this.cfg.owner}/${this.cfg.name}${p}`, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${this.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'mercymed-admin', ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const err = new UpstreamError(
        res.status === 401 ? 'GitHub не принял токен (GITHUB_TOKEN). Проверьте, что он действителен.'
          : res.status === 403 ? 'У токена GitHub нет нужных прав (Contents: Read and write) или исчерпан лимит запросов.'
          : res.status === 404 ? 'Репозиторий, ветка или файл не найдены на GitHub. Проверьте GITHUB_REPO и GITHUB_BRANCH.'
          : `GitHub ответил ошибкой ${res.status}.`,
        res.status === 404 ? 404 : 502,
      );
      (err as any).github = res.status; (err as any).body = text.slice(0, 300);
      throw err;
    }
    return res.status === 204 ? (undefined as T) : res.json();
  }

  async readAll() {
    const ref = await this.gh(`/git/ref/heads/${encodeURIComponent(this.cfg.branch)}`);
    const head = ref.object.sha as string;
    const entries = await Promise.all(CONTENT_FILES.map(async (p) => {
      try {
        const f = await this.gh(`/contents/${p}?ref=${head}`);
        return [p, { text: Buffer.from(f.content, 'base64').toString('utf8'), sha: f.sha }] as const;
      } catch (e) {
        if ((e as any).github === 404) return [p, { text: null, sha: null }] as const;
        throw e;
      }
    }));
    return { head, files: Object.fromEntries(entries) };
  }

  async listImages() {
    const tree = await this.gh(`/git/trees/${encodeURIComponent(this.cfg.branch)}?recursive=1`);
    return (tree.tree as { path: string; type: string }[])
      .filter((x) => x.type === 'blob' && isListedImage(x.path))
      .map((x) => '/' + x.path.replace(/^public\//, ''));
  }

  async readImage(p: string) {
    try {
      const f = await this.gh(`/contents/${p}?ref=${encodeURIComponent(this.cfg.branch)}`);
      if (f.content) return Uint8Array.from(Buffer.from(f.content, 'base64'));
      if (f.download_url) { const r = await fetch(f.download_url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; }
    } catch { /* missing */ }
    return null;
  }

  async publish(changes: CheckedChange[], message: string): Promise<PublishResult> {
    for (let attempt = 0; ; attempt++) {
      const ref = await this.gh(`/git/ref/heads/${encodeURIComponent(this.cfg.branch)}`);
      const parent = ref.object.sha as string;
      // Someone else (or another tab) changed a file since it was loaded: stop instead of overwriting their work
      const conflicts: string[] = [];
      await Promise.all(changes.filter((c) => c.kind === 'json' && c.baseSha !== undefined).map(async (c) => {
        let now: string | null = null;
        try { now = (await this.gh(`/contents/${c.path}?ref=${parent}`)).sha; } catch (e) { if ((e as any).github !== 404) throw e; }
        if ((now ?? null) !== (c.baseSha ?? null)) conflicts.push(c.path);
      }));
      if (conflicts.length) throw new ConflictError(conflicts);

      const commit = await this.gh(`/git/commits/${parent}`);
      const blobs = await Promise.all(changes.map(async (c) => {
        const b = await this.gh('/git/blobs', { method: 'POST', body: { content: Buffer.from(c.bytes).toString('base64'), encoding: 'base64' } });
        return { path: c.path, mode: '100644', type: 'blob', sha: b.sha as string };
      }));
      const tree = await this.gh('/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: blobs } });
      const created = await this.gh('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [parent] } });
      try {
        await this.gh(`/git/refs/heads/${encodeURIComponent(this.cfg.branch)}`, { method: 'PATCH', body: { sha: created.sha, force: false } });
      } catch (e) {
        // The branch moved while we were writing (another publish): try again on top of it
        if ((e as any).github === 422 && attempt < 2) continue;
        throw e;
      }
      return { sha: created.sha, url: created.html_url, files: Object.fromEntries(blobs.map((b) => [b.path, b.sha])) };
    }
  }

  async status(sha: string): Promise<DeployStatus> {
    // Vercel reports each build to GitHub as a deployment and a commit status; read whichever this token may see
    const isVercel = (s: string) => /vercel/i.test(s || '');
    try {
      const deps = await this.gh(`/deployments?sha=${sha}&per_page=10`);
      for (const d of deps as any[]) {
        const st = await this.gh(`/deployments/${d.id}/statuses?per_page=1`);
        const s = (st as any[])[0];
        if (!s) return { state: 'pending' };
        if (s.state === 'success') return { state: 'success', url: s.environment_url || s.target_url };
        if (s.state === 'failure' || s.state === 'error') return { state: 'failure', url: s.target_url, detail: s.description };
        return { state: 'pending', url: s.target_url };
      }
    } catch { /* no permission for deployments */ }
    try {
      const combined = await this.gh(`/commits/${sha}/status`);
      const v = (combined.statuses as any[]).find((s) => isVercel(s.context) || isVercel(s.target_url));
      if (v) return { state: v.state === 'success' ? 'success' : v.state === 'pending' ? 'pending' : 'failure', url: v.target_url, detail: v.description };
    } catch { /* no permission for statuses */ }
    try {
      const runs = await this.gh(`/commits/${sha}/check-runs`);
      const v = (runs.check_runs as any[]).find((r) => isVercel(r.name) || isVercel(r.app?.slug));
      if (v) return v.status !== 'completed' ? { state: 'pending' } : { state: v.conclusion === 'success' ? 'success' : 'failure', url: v.details_url };
    } catch { /* no permission for checks */ }
    return { state: 'unknown' };
  }
}

// ---------- Files on this computer (development) ----------
class LocalStore implements Store {
  mode = 'local' as const;
  label = 'локальные файлы';
  private root = process.cwd();
  private sha = (b: Uint8Array) => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');

  async readAll() {
    const files: Record<string, FileState> = {};
    for (const p of CONTENT_FILES) {
      try { const buf = await fs.readFile(path.join(this.root, p)); files[p] = { text: buf.toString('utf8'), sha: this.sha(buf) }; }
      catch { files[p] = { text: null, sha: null }; }
    }
    return { head: 'local', files };
  }

  async listImages() {
    const out: string[] = [];
    const walk = async (dir: string) => {
      for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) await walk(full);
        else { const rel = path.relative(this.root, full).split(path.sep).join('/'); if (isListedImage(rel)) out.push('/' + rel.replace(/^public\//, '')); }
      }
    };
    await walk(path.join(this.root, 'public/images'));
    return out.sort();
  }

  async readImage(p: string) {
    try { return new Uint8Array(await fs.readFile(path.join(this.root, p))); } catch { return null; }
  }

  async publish(changes: CheckedChange[]): Promise<PublishResult> {
    const conflicts: string[] = [];
    for (const c of changes.filter((x) => x.kind === 'json' && x.baseSha !== undefined)) {
      let now: string | null = null;
      try { now = this.sha(await fs.readFile(path.join(this.root, c.path))); } catch { /* new file */ }
      if (now !== (c.baseSha ?? null)) conflicts.push(c.path);
    }
    if (conflicts.length) throw new ConflictError(conflicts);
    const files: Record<string, string> = {};
    for (const c of changes) {
      const full = path.join(this.root, c.path);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, c.bytes);
      files[c.path] = this.sha(c.bytes);
    }
    return { sha: 'local-' + Date.now(), url: '', files };
  }

  async status(): Promise<DeployStatus> { return { state: 'success', detail: 'local' }; }
}

/**
 * The store for this server, or null when the admin panel is not set up here.
 * The dev server always edits the files on this computer (so trying the panel locally never touches the live site),
 * unless ADMIN_STORE=github asks for the repository on purpose.
 */
export function getStore(): Store | null {
  const forced = env('ADMIN_STORE');
  if (import.meta.env.DEV && forced !== 'github') return new LocalStore();
  if (env('GITHUB_TOKEN')) return new GitHubStore();
  return null;
}
