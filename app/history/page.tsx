'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { HistoryPage, HistoryRecord } from '@/lib/history-types';
import { Colophon, FolioTitle, Masthead, WaitPage } from '../_ui/edition';

export const dynamic = 'force-dynamic';

const beijing = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const no = (n: number) => String(n).padStart(2, '0');
const policy = '从新版启用起收录；普通用户和管理员都只能查看自己最近 50 次生成记录。';

function imageUrl(raw: string | null, privatePreview = false) {
  if (!raw?.trim()) return null;
  try {
    const u = new URL(raw, window.location.origin);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return null;
    if (privatePreview && u.origin !== window.location.origin) return null;
    return u.href;
  } catch { return null; }
}

function Plate({ image, index, sheet }: {
  image: HistoryRecord['images'][number]; index: number; sheet: string;
}) {
  // Only fetch a same-origin preview automatically. Opening a source URL is the reader's choice.
  const src = imageUrl(image.previewUrl, true);
  const source = imageUrl(image.sourceUrl);
  const [bad, setBad] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const caption = `第 ${sheet} 则手记，图版 ${index + 1}`;
  const inspect = () => { setPreviewFailed(false); setOpen(true); dialog.current?.showModal(); };
  return <figure className="history-plate">
    {src && !bad ? <button type="button" className="history-mat" aria-haspopup="dialog" onClick={inspect} aria-label={`${caption}，打开大图预览`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Keep authenticated media out of the shared Next image optimizer. */}
      <img src={src} alt={caption} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />
      <span className="history-zoom" aria-hidden="true">查看大图 ⤢</span>
    </button> : <div className="history-mat history-missing"><span className="micro" aria-hidden="true">PL. {no(index + 1)}</span><strong>{bad ? '预览未能载入' : '未留存预览'}</strong><small>{source ? '可用下方源图链接尝试查看。' : '提示词与生成参数仍可查阅。'}</small></div>}
    <dialog className="history-lightbox" ref={dialog} aria-label={`${caption}预览`} onClose={() => setOpen(false)}>
      <header><span className="plate-no">{caption}</span><button className="button-sub" type="button" onClick={() => dialog.current?.close()}>关闭预览</button></header>
      {open && src && (previewFailed ? <p role="status">预览未能载入，请关闭预览返回稿笺。</p>
        // eslint-disable-next-line @next/next/no-img-element -- Use the same private image URL as the thumbnail.
        : <img src={src} alt={caption} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setPreviewFailed(true)} />)}
    </dialog>
    <figcaption><span className="plate-no">PL. {no(index + 1)}</span>
      {source && <a href={source} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" aria-label={`${caption}，在新标签页打开源图（可能过期）`}>源图（可能过期）↗</a>}
    </figcaption>
  </figure>;
}

function Sheet({ record: r, index }: {record: HistoryRecord; index: number}) {
  const stamp = new Date(r.createdAt);
  const sheet = no(index + 1);
  const hasTime = Number.isFinite(stamp.valueOf());
  return <article className="history-sheet" aria-labelledby={`sheet-${sheet}`}>
    <div className="history-copy">
      <header><span className="kicker">手记 / {sheet}</span><h3 id={`sheet-${sheet}`}>
        {hasTime ? <time dateTime={stamp.toISOString()}>{beijing.format(stamp)}</time> : '日期未记录'} <small>北京时间</small>
      </h3></header>
      <p className="history-prompt">{r.prompt || '（未记录提示词）'}</p>
      <p className="history-spec"><span>模型 <b>{r.model || '未记录'}</b></span><span>尺寸 <b>{r.size || '未记录'}</b></span></p>
      <details className="fold"><summary>展开稿笺 <small>全部参数</small></summary><dl className="history-params">
        <dt>提示词</dt><dd>{r.prompt || '未填写'}</dd><dt>反向提示词</dt><dd>{r.negativePrompt || '未填写'}</dd>
        <dt>模型</dt><dd>{r.model || '未记录'}</dd><dt>尺寸</dt><dd>{r.size || '未记录'}</dd>
        <dt>步数</dt><dd>{r.steps ?? '模型默认'}</dd><dt>生成张数</dt><dd>{r.count}</dd>
      </dl></details>
      <a className="text-link history-reuse" href={`/?reuse=${encodeURIComponent(r.id)}#prompt`}>带回稿笺 <span aria-hidden="true">→</span></a>
    </div>
    <div className="history-prints" aria-label={`第 ${sheet} 则手记的生成结果`}>
      {r.images.length ? r.images.map((image, i) => <Plate image={image} sheet={sheet} index={i} key={`${i}:${image.previewUrl ?? ''}:${image.sourceUrl ?? ''}`} />)
        : <p className="history-mat history-missing"><strong>没有留存图版</strong><small>本次的提示词与参数仍可查阅。</small></p>}
    </div>
  </article>;
}

export default function PrivateAlbum() {
  const [records, setRecords] = useState<HistoryRecord[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (before: string | null = null) => {
    // Some embedded WebViews report hidden even when they are displayed. An initial
    // authenticated read must still run; pagehide/restore separately clear old records.
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const url = '/api/history' + (before === null ? '' : `?before=${encodeURIComponent(before)}`);
      const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
      if (controller.signal.aborted) return;
      if (res.status === 401) {
        setRecords(null); setCursor(null);
        window.location.replace('/login');
        return;
      }
      if (!res.ok) throw new Error(`图册读取失败（HTTP ${res.status}）。`);
      const data: HistoryPage = await res.json();
      if (!Array.isArray(data?.records) || (data.nextCursor !== null && typeof data.nextCursor !== 'string')) {
        throw new Error('图册返回了无法读取的页。');
      }
      if (controller.signal.aborted) return;
      setRecords(old => {
        const previous = before !== null ? old ?? [] : [];
        const seen = new Set(previous.map(r => r.id));
        const merged = [...previous];
        for (const r of data.records) if (!seen.has(r.id)) { merged.push(r); seen.add(r.id); }
        return merged;
      });
      setCursor(data.nextCursor === before ? null : data.nextCursor);
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error && e.message.startsWith('图册') ? e.message : '未能读取图册，请检查网络后重试。');
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }, []);

  useEffect(() => {
    const abort = () => { request.current?.abort(); request.current = null; };
    // Do not restore another session's plates from an inactive tab or back/forward snapshot.
    const forget = () => { abort(); setRecords(null); setCursor(null); setBusy(false); setError(''); };
    const visibility = () => { if (document.hidden) forget(); else void load(); };
    const restored = (e: PageTransitionEvent) => { if (e.persisted) { forget(); void load(); } };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', forget);
    window.addEventListener('pageshow', restored);
    void load();
    return () => {
      abort();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', forget);
      window.removeEventListener('pageshow', restored);
    };
  }, [load]);

  if (records === null && !error) return <WaitPage text="正在翻开我的图册…" />;
  return <div className="edition">
    <Masthead section="我的图册"><a className="text-link" href="/">返回创作台</a></Masthead>
    <main className="history-album">
      <FolioTitle kicker="04 / PRIVATE ARCHIVE" title="我的图册" intro={policy} />
      <section aria-labelledby="archive-index">
        <header className="history-index"><span className="kicker" lang="en">INDEX</span><h2 id="archive-index">显影记录</h2>
          <p role="status">{records !== null ? `已显示 ${records.length} 则 · 由新到旧` : '暂未读取'}</p>
        </header>
        {records?.map((r, i) => <Sheet key={r.id} record={r} index={i} />)}
        {records?.length === 0 && <div className="history-blank"><p className="kicker" lang="en">BLANK FOLIO / 00</p>
          <h3>还没有显影记录</h3><p>在创作台写下提示词，完成生成后，第一张图版就会收在这里。旧版记录不会补入。</p>
          <a className="button-sub" href="/#prompt">去写第一则稿笺 →</a></div>}
        {error && <p className="message error history-error" role="alert">{error}{records !== null && ' 已载入的记录仍在上方。'}</p>}
        {(error || cursor !== null) && <div className="history-tail"><button type="button" className="button-sub" disabled={busy} onClick={() => void load(cursor)}>
          {busy ? '正在读取…' : error ? '重新读取' : '加载更多记录 ↓'}</button></div>}
        {!!records?.length && cursor === null && !error && <p className="history-end">— 已到册末 —</p>}
      </section>
    </main><Colophon page="04" />
  </div>;
}
