import type { ReactNode } from 'react';
import { useWS } from '../workspace';

export function SectionHead({ title, text, action }: { title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <header className="adm-head">
      <div><h1>{title}</h1>{text && <p>{text}</p>}</div>
      {action && <div className="adm-head__action">{action}</div>}
    </header>
  );
}

export const getPath = (obj: any, path: (string | number)[]) => path.reduce((o, k) => (o == null ? o : o[k]), obj);
export function setPath(obj: any, path: (string | number)[], value: unknown) {
  let o = obj;
  for (let i = 0; i < path.length - 1; i++) {
    if (o[path[i]] == null || typeof o[path[i]] !== 'object') o[path[i]] = typeof path[i + 1] === 'number' ? [] : {};
    o = o[path[i]];
  }
  o[path[path.length - 1]] = value;
}

/** A page text in all three languages (it lives in ky.json, ru.json and en.json under the same key). */
export function useText(path: (string | number)[]): [Record<string, string>, (v: Record<string, string>) => void] {
  const ws = useWS();
  const value = { ky: getPath(ws.draft.ky, path) ?? '', ru: getPath(ws.draft.ru, path) ?? '', en: getPath(ws.draft.en, path) ?? '' };
  const set = (v: Record<string, string>) => {
    for (const l of ['ky', 'ru', 'en'] as const) if (v[l] !== value[l]) ws.update(l, (d) => setPath(d, path, v[l]));
  };
  return [value, set];
}
