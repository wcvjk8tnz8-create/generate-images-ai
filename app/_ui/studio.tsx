import { useRef } from 'react';
import { Masthead, Colophon, Chapter } from './edition';

type Image = {url?:string;b64_json?:string};
export interface StudioProps {
  email:string; admin:boolean; remaining:number|null; limit:number|null;
  configured:boolean; pendingConfig:boolean; configError:string;
  allowed:string[]; canSelect:boolean; model:string; setModel:(s:string)=>void;
  prompt:string; setPrompt:(s:string)=>void; negative:string; setNegative:(s:string)=>void;
  sizes:string[]; size:string; setSize:(s:string)=>void; n:number; setN:(n:number)=>void;
  steps:string; setSteps:(s:string)=>void; busy:boolean; error:string; images:Image[]; caption:string;
  archiveNote?:string; reuseNote?:string;
  generate:()=>void; logout:()=>void;
}
const fragments=[['渡口','细雨刚停，渡口的石阶泛着水光。一条小船从远岸靠近。'],['夜书店','打烊前的旧书店，柜台上亮着一盏绿罩灯，窗外的街道已经入夜。'],['春山','茶园的窄路绕过半山。一位背着竹篓的人，刚好走进早春的雾里。']];
export function Studio(p:StudioProps) {
  const pencil=useRef<HTMLTextAreaElement>(null);
  function insert(line:string) {
    const el=pencil.current, start=el?.selectionStart ?? p.prompt.length, end=el?.selectionEnd ?? start;
    const text=(start && !/\s$/.test(p.prompt.slice(0,start)) ? '\n' : '')+line;
    if(p.prompt.length-(end-start)+text.length>12000) return;
    p.setPrompt(p.prompt.slice(0,start)+text+p.prompt.slice(end));
    requestAnimationFrame(()=>{el?.focus(); el?.setSelectionRange(start+text.length,start+text.length);});
  }
  return <div className="edition"><Masthead section="创作台"><span className="byline-email" title={p.email}>{p.email}</span><a className="text-link" href="/history">我的图册</a>{p.admin && <a className="text-link" href="/admin">编辑部</a>}<button className="quiet-action" onClick={p.logout}>退出</button></Masthead>
    <main className="studio-main"><div className="studio-heading"><div><p className="kicker"><span className="red-rule"/> 卷一 &nbsp;/&nbsp; 图像手记</p><h1>落笔成景<span className="end-stop">。</span></h1><p className="standfirst">从一盏灯、一条河，或一句没写完的话开始。</p></div>
      <aside className="allowance" aria-label="今日生图额度"><span className="micro">{p.admin?'编辑权限':'今日可生成'}</span>{p.admin?<strong className="unlimited">不限次</strong>:<strong>{p.remaining ?? 0}<small> / {p.limit ?? 0} 次</small></strong>}<span className="allowance-foot">{p.admin?'管理员账号':'北京时间零点重置'}</span></aside>
    </div>
    <div className="spread"><section className="manuscript" aria-labelledby="prompt-label"><Chapter n="01" title="写作稿笺" en="MANUSCRIPT"/>
      <form className="manuscript-form" onSubmit={e=>{e.preventDefault(); if(!p.busy && p.configured && p.model) p.generate();}}>
        {p.reuseNote && <p className="message" role="status">{p.reuseNote}</p>}
        <div className="label-line"><label className="field-label" id="prompt-label" htmlFor="prompt">提示词</label><span className="micro" aria-hidden="true">稿纸 · 正文</span></div>
        <textarea id="prompt" className="ruled-input" ref={pencil} rows={3} maxLength={12000} value={p.prompt} onChange={e=>p.setPrompt(e.target.value)} placeholder="写下你想看见的画面……" required />
        <div className="seeds"><span>借一句</span>{fragments.map(([title,line])=><button key={title} type="button" onClick={()=>insert(line)} aria-label={`插入「${title}」提示词`}>{title}</button>)}</div>
        <div className="setting-pair"><div><label className="field-label" htmlFor="model">生图模型</label>{p.canSelect?<select className="field" id="model" value={p.model} onChange={e=>p.setModel(e.target.value)}>{p.allowed.map(m=><option key={m}>{m}</option>)}</select>:<input className="field" id="model" value={p.model || (p.pendingConfig?'正在读取…':'尚未设置模型')} readOnly/>}</div>
        <div><label className="field-label" htmlFor="size">画幅尺寸</label><select className="field" id="size" value={p.size} onChange={e=>p.setSize(e.target.value)}>{p.sizes.map(s=><option key={s} value={s}>{s.replace('x',' × ')}</option>)}</select></div></div>
        <details className="fold"><summary><span>更多设置</span><small>负向提示词、数量与步数</small></summary><div className="fold-body"><label className="field-label" htmlFor="negative">负向提示词 <small>选填</small></label><input className="field" id="negative" maxLength={12000} value={p.negative} onChange={e=>p.setNegative(e.target.value)} placeholder="不希望出现在画面里的内容"/>
        <div className="setting-pair"><div><label className="field-label" htmlFor="count">数量</label><input id="count" className="field" type="number" min="1" max={p.admin?4:1} value={p.admin?p.n:1} readOnly={!p.admin} onChange={e=>p.setN(Number(e.target.value)||1)}/></div><div><label className="field-label" htmlFor="steps">生成步数 <small>选填</small></label><input className="field" type="number" id="steps" min="1" max="150" value={p.steps} placeholder="模型默认" onChange={e=>p.setSteps(e.target.value)}/></div></div></div></details>
        {!p.pendingConfig && !p.configured && !p.configError && <p className="message">{p.admin?<a href="/admin">请到编辑部配置生图 API 和模型 →</a>:'生图服务尚未配置，请联系管理员。'}</p>}
        {p.configError && <p className="message error" role="alert">{p.configError}</p>}{p.error && <p className="message error" role="alert">{p.error}</p>}
        <div className="submit-row"><button className="button" type="submit" disabled={p.busy || !p.configured || !p.model}>{p.busy?'正在生成…':'生成图片'}<span aria-hidden="true">↗</span></button>{p.images.length>0 && !p.busy?<a className="text-link" href="#plates">查看本次图版 ↓</a>:<span className="hint">{p.admin?'管理员 · 不限次数':'每次 1 张 · 消耗 1 次额度'}</span>}</div>
      </form></section>
      <aside className="plates" id="plates" aria-label="图版与生成结果"><Chapter n="02" title="图版" en="PLATES"/>
        {p.busy ? <div className="plate-wait" role="status"><span className="ink-dot"/><h3>正在显影</h3><p>图片生成中，请保留此页。</p></div> : p.images.length ? p.images.map((im,i)=>{const src=im.url || (im.b64_json?'data:image/png;base64,'+im.b64_json:'');return src?<figure className="print-block" key={`${i}-${src.slice(-18)}`}><div className="result-mat"><img className="result-image" src={src} alt={`本次生成图 ${i+1}：${p.caption.slice(0,110)}`}/></div><figcaption><span className="plate-no">FIG. {String(i+1).padStart(2,'0')} / 生成图</span><p className="image-prompt">{p.caption}</p><a className="text-link" href={src} download={`纸上显影-${i+1}.png`} target="_blank" rel="noopener noreferrer">下载原图 ↗</a></figcaption></figure>:null;}) : <figure className="print-block"><div className="print-mat"><img className="ferry" src="/folio-ferry.svg" width="720" height="410" alt="木刻风卷首插图：一叶渡船驶过层山之间的江面"/></div><figcaption><div className="caption-line"><span className="plate-no">PL. 01 / 卷首插图</span><span className="proof-mark">木刻习作</span></div><h3>江上候渡</h3><p>远岸的树先沉进暮色，渡船还留着一点光。</p></figcaption></figure>}
        {p.archiveNote && !p.busy && p.images.length>0 && <p className="message" role="status">{p.archiveNote} <a href="/history">打开我的图册</a></p>}
        <p className="plate-tail" role="status">{p.busy?'请稍候。':p.images.length?`本次共 ${p.images.length} 张，可打开原图保存。`:'此页暂为卷首插图，生成后在这里看你的作品。'}</p>
      </aside>
    </div></main><Colophon page="02"/></div>;
}
