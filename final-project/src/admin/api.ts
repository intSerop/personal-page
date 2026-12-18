// The admin panel's server: /api/admin/<action>. Injected only on the dev server and in Vercel builds (astro.config.mjs),
// so a plain static build of the site has no server code at all.
import type { APIRoute } from 'astro';
import { checkChange, isImagePath, type Change } from './server/files';
import { cookieHeader, expectedPassword, makeToken, passwordMatches, readCookie, tokenValid, tooManyAttempts, noteFailure, clearFailures } from './server/session';
import { ConflictError, getStore, UpstreamError } from './server/store';
import { env, repoConfig } from './server/env';

export const prerender = false;

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const fail = (message: string, status = 400, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function setupHelp() {
  return {
    error: 'Админ-панель ещё не настроена на сервере.',
    setup: [
      'Vercel → проект → Settings → Environment Variables:',
      'ADMIN_PASSWORD — пароль для входа сотрудников;',
      'GITHUB_TOKEN — токен GitHub с правом Contents: Read and write на этот репозиторий.',
      'После этого сделайте Redeploy.',
    ],
  };
}

const handler: APIRoute = async ({ request, params, clientAddress, url }) => {
  const action = (params.path ?? '').replace(/\/+$/, '');
  const store = getStore();
  const local = store?.mode === 'local';
  const secure = url.protocol === 'https:';
  let ip = 'unknown';
  try { ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || clientAddress || 'unknown'; } catch { /* no address in dev */ }

  const authed = tokenValid(readCookie(request.headers.get('cookie')));
  const isPost = request.method === 'POST';
  // Mutating requests must come from the admin page itself (a header other sites cannot send without permission)
  if (isPost && request.headers.get('x-mm-admin') !== '1') return fail('Запрос отклонён.', 403);

  if (action === 'session' && request.method === 'GET') {
    return json({
      authenticated: authed && !!store,
      configured: !!store && !!expectedPassword(local),
      mode: store?.mode ?? 'unconfigured',
      label: store?.label ?? '',
      localHint: local && !env('ADMIN_PASSWORD'),
      ...(store ? {} : setupHelp()),
    });
  }

  if (action === 'login' && isPost) {
    if (!store) return json(setupHelp(), 503);
    const expected = expectedPassword(local);
    if (!expected) return json(setupHelp(), 503);
    if (tooManyAttempts(ip)) return fail('Слишком много попыток. Подождите 10 минут.', 429);
    const body = await request.json().catch(() => ({}));
    if (!passwordMatches(String(body.password ?? ''), expected)) {
      noteFailure(ip);
      await sleep(700);
      return fail('Неверный пароль.', 401);
    }
    clearFailures(ip);
    return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader(makeToken(), secure) });
  }

  if (action === 'logout' && isPost) return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', secure, 0) });

  if (!store) return json(setupHelp(), 503);
  if (!authed) return fail('Нужно войти заново.', 401, { relogin: true });

  try {
    if (action === 'content' && request.method === 'GET') {
      const [{ head, files }, images] = await Promise.all([store.readAll(), store.listImages().catch(() => [])]);
      return json({ head, files, images, mode: store.mode, label: store.label, branch: repoConfig().branch });
    }

    if (action === 'image' && request.method === 'GET') {
      const p = url.searchParams.get('path') ?? '';
      const file = p.replace(/^\/+/, '');
      const full = file.startsWith('public/') ? file : `public/${file}`;
      if (!isImagePath(full)) return fail('Недопустимый путь.', 400);
      const bytes = await store.readImage(full);
      if (!bytes) return fail('Не найдено.', 404);
      const type = full.endsWith('.png') ? 'image/png' : full.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      return new Response(bytes, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=300' } });
    }

    if (action === 'publish' && isPost) {
      const body = await request.json().catch(() => null);
      const changes: Change[] = Array.isArray(body?.files) ? body.files : [];
      if (!changes.length) return fail('Нет изменений для публикации.');
      if (changes.length > 40) return fail('Слишком много файлов за один раз.');
      const checked = changes.map(checkChange);
      const summary = String(body?.message ?? '').replace(/[\r\n]+/g, ' ').slice(0, 120) || 'обновление контента';
      const result = await store.publish(checked, `Админ-панель: ${summary}`);
      return json(result);
    }

    if (action === 'status' && request.method === 'GET') {
      const sha = url.searchParams.get('sha') ?? '';
      if (!/^[0-9a-f]{40}$|^local-\d+$/.test(sha)) return fail('Неверный идентификатор.');
      return json(await store.status(sha));
    }
  } catch (e) {
    if (e instanceof ConflictError) return fail('Данные изменились с момента загрузки (например, в другой вкладке или другим сотрудником). Загрузите свежие данные и повторите изменения.', 409, { conflicts: e.paths });
    if (e instanceof UpstreamError) return fail(e.message, e.status);
    return fail((e as Error).message || 'Неизвестная ошибка.', 400);
  }

  return fail('Не найдено.', 404);
};

export const GET = handler;
export const POST = handler;
