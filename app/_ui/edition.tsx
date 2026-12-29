import type { ReactNode } from 'react';

/** The imprint is an open sheet, its blank margin catching the sun. */
export function Imprint() {
  return <svg className="imprint" viewBox="0 0 42 42" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="40" height="40" rx="2" fill="currentColor"/>
    <g stroke="#f7f1e5" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M7 28q6-2.6 13 1.8 7-4.4 15-1.8M7 32q7-2.4 13 1.5 7.6-4 15-1.5M7.5 24l6.4-7.8 5 5.8 6-9.2 9.6 10"/>
    </g><circle cx="13" cy="10.5" r="3.1" fill="#f7f1e5"/>
  </svg>;
}

export function Masthead({section, children}:{section:string; children?:ReactNode}) {
  return <header className="masthead">
    <a className="imprint-link" href="/" aria-label="纸上显影，返回创作台"><Imprint/><span className="imprint-titles"><b>纸上显影</b><small lang="en">PAPER EXPOSURES</small></span></a>
    <div className="mast-tools"><span className="section-loc">{section}</span>{children}</div>
  </header>;
}

export function FolioTitle({kicker,title,intro}:{kicker:string;title:string;intro?:string}) {
  return <div className="folio-title"><div><p className="kicker">{kicker}</p><h1>{title}<span className="end-stop" aria-hidden="true">。</span></h1></div>{intro && <p className="folio-intro">{intro}</p>}</div>;
}
export function Colophon({page}:{page:string}) {
  return <footer className="colophon"><span>纸上显影 <i aria-hidden="true">/</i> 图像手记</span><span lang="en">FOLIO <b>{page}</b></span></footer>;
}
export function WaitPage({text}:{text:string}) {
  return <div className="edition"><Masthead section="图像手记"/><main className="interleaf" aria-busy="true"><span className="kicker">PAPER EXPOSURES</span><p role="status"><span className="ink-dot" aria-hidden="true"/>{text}</p></main></div>;
}
export function Chapter({n,title,en}:{n:string;title:string;en:string}) {
  return <header className="chapter"><span className="chapter-num">{n}</span><h2>{title}</h2><span className="chapter-en" lang="en">{en}</span></header>;
}
