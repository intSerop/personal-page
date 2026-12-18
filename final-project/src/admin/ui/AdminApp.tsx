import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, type Session } from './api';
import { WorkspaceProvider, useWS } from './workspace';
import { Dialog, Icon } from './components';
import TeamSection from './sections/Team';
import ServicesSection from './sections/Services';
import PartnersSection from './sections/Partners';
import ContactsSection from './sections/Contacts';
import HomeSection from './sections/Home';
import TextsSection from './sections/Texts';

const NAV = [
  { id: 'team', label: 'Команда', icon: 'users', C: TeamSection },
  { id: 'services', label: 'Услуги', icon: 'stethoscope', C: ServicesSection },
  { id: 'partners', label: 'Партнёры', icon: 'building-2', C: PartnersSection },
  { id: 'home', label: 'Главная и фото', icon: 'home', C: HomeSection },
  { id: 'contacts', label: 'Контакты', icon: 'phone', C: ContactsSection },
  { id: 'texts', label: 'Тексты сайта', icon: 'type', C: TextsSection },
] as const;

export default function AdminApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState('');
  const check = () => api.session().then(setSession).catch((e: ApiError) => setError(e.message));
  useEffect(() => { check(); }, []);

  if (error) return <Splash><h1>Админ-панель недоступна</h1><p>{error}</p><p className="adm-muted">Админ-панель работает на сайте в Vercel и при запуске <code>npm run dev</code>.</p></Splash>;
  if (!session) return <Splash><span className="adm-spinner" aria-label="Загрузка" /></Splash>;
  if (!session.configured) return <Setup session={session} />;
  if (!session.authenticated) return <Login session={session} onDone={check} />;
  return <WorkspaceProvider><Workspace session={session} onLogout={() => setSession({ ...session, authenticated: false })} /></WorkspaceProvider>;
}

function Splash({ children }: { children: React.ReactNode }) {
  return <main className="adm-splash"><div className="adm-splash__card"><img src="/images/logo/mercymed-logo-horizontal.svg" alt="MercyMed" width="186" height="58" />{children}</div></main>;
}

function Setup({ session }: { session: Session }) {
  return (
    <Splash>
      <h1>Админ-панель ещё не настроена</h1>
      <p>Чтобы сотрудники могли входить и менять сайт, разработчику нужно один раз добавить две настройки:</p>
      <ol className="adm-steps">{(session.setup ?? []).map((s) => <li key={s}>{s}</li>)}</ol>
      <p className="adm-muted">Подробная инструкция — в файле ADMIN.md в репозитории сайта.</p>
    </Splash>
  );
}

function Login({ session, onDone }: { session: Session; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await api.login(password); onDone(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  return (
    <Splash>
      <form className="adm-login" onSubmit={submit}>
        <span className="adm-login__lock"><Icon name="lock" size={22} /></span>
        <h1>Вход в админ-панель</h1>
        <p>Здесь можно менять врачей, услуги, партнёров, контакты, фото и тексты сайта.</p>
        <label className="adm-login__field"><span>Пароль</span><input type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {session.localHint && <p className="adm-hint-box">Локальный режим: пароль <b>admin</b>. Изменения сохраняются в файлы на этом компьютере.</p>}
        {error && <p className="adm-error" role="alert">{error}</p>}
        <button className="adm-btn adm-btn--primary adm-btn--lg" type="submit" disabled={busy || !password}>{busy ? 'Проверка…' : 'Войти'}</button>
      </form>
    </Splash>
  );
}

function Workspace({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const ws = useWS();
  const [loadError, setLoadError] = useState('');
  const [section, setSection] = useState(() => (typeof location !== 'undefined' && NAV.some((n) => `#${n.id}` === location.hash) ? location.hash.slice(1) : 'team'));
  const [relogin, setRelogin] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    ws.onAuthLost(() => setRelogin(true));
    ws.load().catch((e) => setLoadError((e as Error).message));
  }, []);
  useEffect(() => { history.replaceState(null, '', `#${section}`); window.scrollTo({ top: 0 }); }, [section]);
  // Leaving with unpublished changes asks first
  const pending = ws.ready ? ws.dirty.length + Object.keys(ws.uploads).length : 0;
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (pending) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [pending]);

  if (loadError) return <Splash><h1>Не удалось загрузить данные</h1><p>{loadError}</p><button className="adm-btn adm-btn--primary" type="button" onClick={() => location.reload()}>Попробовать снова</button></Splash>;
  if (!ws.ready) return <Splash><span className="adm-spinner" aria-label="Загрузка" /><p className="adm-muted">Загрузка данных сайта…</p></Splash>;

  const Current = NAV.find((n) => n.id === section)?.C ?? TeamSection;
  const logout = async () => { await api.logout().catch(() => {}); onLogout(); };

  return (
    <div className="adm-app">
      <aside className="adm-side">
        <div className="adm-side__brand"><img src="/images/logo/mercymed-emblem.svg" alt="" width="28" height="31" /><span><strong>MercyMed</strong><small>Админ-панель</small></span></div>
        <nav className="adm-side__nav" aria-label="Разделы">
          {NAV.map((n) => (
            <button key={n.id} type="button" className={section === n.id ? 'is-on' : ''} aria-current={section === n.id ? 'page' : undefined} onClick={() => setSection(n.id)}>
              <span className="adm-side__ico"><Icon name={n.icon} size={16} /></span>{n.label}
            </button>
          ))}
        </nav>
        <div className="adm-side__foot">
          <a href="/" target="_blank" rel="noopener" className="adm-side__link"><Icon name="external" size={15} />Открыть сайт</a>
          <button type="button" className="adm-side__link" onClick={logout}><Icon name="logout" size={15} />Выйти</button>
          <p className="adm-side__mode" title={ws.label}>{ws.mode === 'local' ? 'Локальные файлы' : 'Сайт на Vercel'}</p>
        </div>
      </aside>

      <main className="adm-main">
        <Current />
      </main>

      <PublishBar pending={pending} onDiscard={() => setConfirmDiscard(true)} />

      {confirmDiscard && (
        <Dialog title="Отменить все изменения?" onClose={() => setConfirmDiscard(false)} actions={<>
          <button type="button" className="adm-btn" onClick={() => setConfirmDiscard(false)}>Нет</button>
          <button type="button" className="adm-btn adm-btn--danger-solid" onClick={() => { ws.discard(); setConfirmDiscard(false); }}>Отменить изменения</button>
        </>}>Всё, что вы изменили и ещё не опубликовали, вернётся как было.</Dialog>
      )}
      {relogin && <ReLogin onDone={() => setRelogin(false)} />}
    </div>
  );
}

function PublishBar({ pending, onDiscard }: { pending: number; onDiscard: () => void }) {
  const ws = useWS();
  const st = ws.publishState;
  const photos = Object.keys(ws.uploads).length;
  const NAMES: Record<string, string> = { site: 'контакты и главная', team: 'команда', services: 'услуги', partners: 'партнёры', en: 'тексты', ru: 'тексты', ky: 'тексты' };
  const what = [...new Set(ws.dirty.map((k) => NAMES[k]))];
  if (photos && !what.length) what.push('фото');

  if (st.phase === 'conflict') {
    return (
      <Dialog title="Данные уже изменились" onClose={ws.dismiss} actions={<>
        <button type="button" className="adm-btn" onClick={() => ws.takeTheirs()}>Загрузить свежие</button>
        <button type="button" className="adm-btn adm-btn--primary" onClick={() => ws.overwrite()}>Опубликовать мои</button>
      </>}>
        Пока вы работали, кто-то изменил тот же раздел (например, в другой вкладке). «Загрузить свежие» возьмёт их версию этих разделов, остальные ваши правки останутся. «Опубликовать мои» запишет ваши изменения поверх.
      </Dialog>
    );
  }

  let content: React.ReactNode = null;
  if (st.phase === 'saving') content = <><span className="adm-spinner adm-spinner--sm" /><span>{st.note}</span></>;
  else if (st.phase === 'deploying') content = <><span className="adm-spinner adm-spinner--sm" /><span>{st.local ? 'Сохранено. Обновляем страницы…' : 'Сохранено. Сайт обновляется, обычно это занимает 1–2 минуты.'}</span></>;
  else if (st.phase === 'done') content = <><span className="adm-dot adm-dot--ok" /><span>{st.local ? 'Готово: файлы сохранены, сайт в режиме разработки уже обновился.' : 'Готово: изменения на сайте.'}</span><a className="adm-btn adm-btn--plain" href={st.url || '/'} target="_blank" rel="noopener">Открыть сайт<Icon name="external" size={14} /></a><button type="button" className="adm-iconbtn" onClick={ws.dismiss} aria-label="Скрыть"><Icon name="x" /></button></>;
  else if (st.phase === 'failed') content = <><span className="adm-dot adm-dot--bad" /><span>{st.message}</span>{st.url && <a className="adm-btn adm-btn--plain" href={st.url} target="_blank" rel="noopener">Подробнее</a>}<button type="button" className="adm-iconbtn" onClick={ws.dismiss} aria-label="Скрыть"><Icon name="x" /></button></>;

  if (!pending && !content) return null;
  return (
    <div className={`adm-publish${pending ? ' has-changes' : ''}`} role="status">
      {content ? <div className="adm-publish__status">{content}</div> : null}
      {pending > 0 && st.phase !== 'saving' && (
        <div className="adm-publish__changes">
          <span className="adm-publish__count"><b>Не опубликовано:</b> {what.join(', ')}{photos ? ` · новых фото: ${photos}` : ''}</span>
          <button type="button" className="adm-btn adm-btn--plain" onClick={onDiscard}><Icon name="undo" size={15} />Отменить</button>
          <button type="button" className="adm-btn adm-btn--primary" onClick={() => ws.publish()}>Опубликовать</button>
        </div>
      )}
    </div>
  );
}

function ReLogin({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  return (
    <Dialog title="Войдите снова" onClose={() => {}} actions={<button type="button" className="adm-btn adm-btn--primary" onClick={async () => { try { await api.login(password); onDone(); } catch (e) { setError((e as Error).message); } }}>Войти</button>}>
      <p>Сеанс закончился. Ваши изменения не потеряны: войдите и опубликуйте их ещё раз.</p>
      <input className="adm-input" type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль" />
      {error && <p className="adm-error">{error}</p>}
    </Dialog>
  );
}
