export const historyStyle = `
.history-album { min-width:0; padding-bottom:clamp(2.5rem,6vw,5rem); }
.history-index { display:flex; align-items:baseline; flex-wrap:wrap; gap:.4rem .8rem; padding:.7rem 0; border-top:2px solid var(--ink); border-bottom:1px solid var(--rule); }
.history-index h2 { font:600 1.35rem/1.5 var(--serif); letter-spacing:.06em; }
.history-index p,.history-end { color:var(--muted); font-size:.78rem; letter-spacing:.035em; }
.history-index p { margin-inline-start:auto; font-variant-numeric:tabular-nums; }
.history-sheet { display:grid; grid-template-columns:minmax(0,.85fr) minmax(0,1.35fr); gap:clamp(1.5rem,5vw,4rem); align-items:start; border-bottom:1px solid var(--rule); padding:clamp(1.5rem,3vw,2.4rem) 0; }
.history-copy,.history-prints,.history-plate { min-width:0; overflow-wrap:anywhere; }
.history-copy h3 { margin:.55rem 0 .85rem; font:600 clamp(1.06rem,2.1vw,1.55rem)/1.45 var(--serif); font-variant-numeric:tabular-nums; }
.history-copy h3 small { display:inline-block; color:var(--muted); font:500 .7rem var(--sans); }
.history-prompt { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; white-space:pre-wrap; font:500 1.06rem/1.75 var(--serif); }
.history-spec { display:flex; flex-wrap:wrap; gap:.25rem .9rem; margin-top:.85rem; color:var(--muted); font-size:.78rem; }
.history-spec b { color:var(--ink); font:500 .78rem/1.6 var(--mono); }
.history-copy .fold { margin-top:.8rem; }
.history-params { margin:0 0 1rem; padding-top:.4rem; display:grid; grid-template-columns:auto minmax(0,1fr); align-items:baseline; gap:.45rem .9rem; font-size:.85rem; }
.history-params dt { color:var(--muted); }
.history-params dd { margin:0; min-width:0; white-space:pre-wrap; }
.history-reuse { display:inline-flex; align-items:center; gap:.5rem; min-height:44px; margin-top:.3rem; font-size:.87rem; }
.history-prints { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.9rem; }
.history-prints > :only-child { grid-column:1 / -1; }
.history-mat { position:relative; display:grid; width:100%; aspect-ratio:4/3; padding:.5rem; border:1px solid var(--rule); background:var(--surface); color:var(--ink); text-decoration:none; }
.history-plate:only-child .history-mat,.history-prints > .history-missing { aspect-ratio:16/9; }
.history-mat img { display:block; width:100%; height:100%; min-width:0; min-height:0; object-fit:contain; }
.history-mat:is(:hover,:focus-visible) { border-color:var(--accent); }
.history-zoom { position:absolute; right:.7rem; bottom:.7rem; color:var(--ink); background:var(--surface); padding:.12rem .48rem; border:1px solid var(--rule); font-size:.72rem; }
.history-missing { text-align:center; align-content:center; justify-items:center; gap:.3rem; border-style:dashed; }
.history-missing strong,.history-blank h3 { font:600 1.1rem/1.45 var(--serif); }
.history-missing small { color:var(--muted); font-size:.75rem; }
.history-plate figcaption { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:.1rem .5rem; margin-top:.3rem; }
.history-plate figcaption a,.history-plate figcaption .hint { color:var(--muted); font-size:.75rem; }
.history-plate figcaption a { display:inline-block; padding:.25rem 0; }
.history-blank { padding:clamp(2rem,6vw,4rem) 0; max-width:31rem; }
.history-blank h3 { font-size:1.55rem; margin:.7rem 0 .4rem; }
.history-blank p:not(.kicker) { margin-bottom:1.25rem; color:var(--muted); }
.history-tail,.history-end { margin-top:1.4rem; text-align:center; }
.history-error { margin-top:1.2rem; }
.history-lightbox { box-sizing:border-box; width:min(calc(100% - 1.5rem),64rem); max-height:94svh; overflow:auto; padding:clamp(.75rem,2vw,1.5rem); border:1px solid var(--rule); background:var(--surface); color:var(--ink); }
.history-lightbox::backdrop { background:rgb(14 16 12 / .8); }
.history-lightbox header { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:.5rem; margin:0 0 .75rem; }
.history-lightbox img { display:block; width:100%; height:auto; max-height:76svh; object-fit:contain; }
body:has(.history-lightbox[open]) { overflow:hidden; }
@media (max-width:48rem) { .history-sheet { grid-template-columns:minmax(0,1fr); gap:.7rem; } }
@media (max-width:26rem) { .history-prints { grid-template-columns:minmax(0,1fr); } .history-index { gap:.25rem .55rem; } }
`;
