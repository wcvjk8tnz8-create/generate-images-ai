export const adminStyle = `
.admin-manual {
  display: grid;
  grid-template-columns: minmax(9rem, 12rem) minmax(0, 1fr);
  align-items: start;
  gap: clamp(1.5rem, 4vw, 4.5rem);
  margin-block: 1.5rem clamp(3rem, 7vw, 6rem);
  color: var(--ink);
}
.admin-index { position: sticky; top: 1.5rem; border-top: 2px solid var(--ink); }
.admin-index .kicker { margin: .8rem 0 1.1rem; }
.admin-index ol { padding: 0; margin: 0; list-style: none; }
.admin-index li { border-bottom: 1px solid var(--rule); }
.admin-index a {
  display: flex; align-items: baseline; gap: .8rem; padding: .8rem 0;
  color: var(--ink); text-decoration: none; font: 600 .95rem/1.45 var(--sans);
}
.admin-index a:hover { text-decoration: underline; text-underline-offset: .24em; }
.admin-index a span, .admin-heading > span {
  color: var(--accent); font: 600 .8rem/1.25 var(--mono); font-variant-numeric: tabular-nums;
}
.admin-content, .admin-fields > *, .admin-policy > *, .admin-model-set { min-width: 0; }
.admin-section { border-top: 2px solid var(--ink); padding-top: 1rem; }
.admin-section + .admin-section { margin-top: clamp(2.4rem, 5vw, 4rem); }
.admin-heading.section-heading {
  display: flex; gap: .8rem; align-items: baseline; margin: 0 0 1.3rem;
  font: 650 clamp(1.45rem, 2.6vw, 2.1rem)/1.25 var(--serif);
  letter-spacing: -.02em; scroll-margin-top: 1.5rem;
}
.admin-heading > span { letter-spacing: .06em; }
.admin-fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.4rem; }
.admin-fields .field-label { display: block; margin: 0 0 .45rem; }
.admin-fields .field { box-sizing: border-box; display: block; min-width: 0; width: 100%; max-width: 100%; }
.admin-fields .field.admin-code, .admin-code { font-family: var(--mono); }
.admin-fields select.field { text-overflow: ellipsis; }
.admin-manual .hint { margin: .45rem 0 0; line-height: 1.55; }
.admin-pair { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .5rem; align-items: stretch; }
.admin-pair button { margin: 0; white-space: nowrap; }
.admin-model-set { padding: 0; border: 0; margin: 0; }
.admin-model-set legend { padding: 0; }
.admin-model-set .hint { margin: 0 0 .75rem; }
.admin-manual-model { margin-top: 1rem; }
.admin-model-list {
  margin-top: .8rem; max-height: 18rem; overflow-y: auto;
  border-block: 1px solid var(--rule); background: var(--surface);
}
.admin-check {
  display: flex; align-items: flex-start; gap: .65rem; min-width: 0; min-height: 44px;
  box-sizing: border-box; padding: .65rem 0; cursor: pointer; line-height: 1.55;
}
.admin-check input { flex: none; width: 1.05rem; height: 1.05rem; margin: .23em 0 0; accent-color: var(--accent); }
.admin-check > span, .admin-manual .message, .admin-notice .message { min-width: 0; overflow-wrap: anywhere; }
.admin-model-list .admin-check { padding-inline: .75rem; font-size: .92rem; }
.admin-model-list .admin-check + .admin-check { border-top: 1px solid var(--rule); }
.admin-policy { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.25rem 2rem; padding: 1.3rem 0; border-block: 1px solid var(--rule); }
.admin-policy .admin-check { font-weight: 600; }
.admin-quota { display: flex; align-items: center; gap: .65rem; }
.admin-quota .field { width: 7rem; max-width: 60%; }
.admin-quota > span { color: var(--muted); font-size: .88rem; }
.admin-save, .admin-roster-head { display: flex; flex-wrap: wrap; gap: .6rem 1rem; align-items: center; }
.admin-save .hint, .admin-roster-head .admin-heading { margin: 0; }
.admin-roster-head { justify-content: space-between; margin-bottom: 1.2rem; }
.admin-manual .message { margin: .6rem 0 0; }
.admin-fields > .message { margin: 0; }
.admin-empty { margin: 0; padding: 1.1rem 0; border-block: 1px solid var(--rule); color: var(--muted); }
.admin-roster { width: 100%; table-layout: fixed; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.admin-roster .admin-role-col { width: 6em; }
.admin-roster .admin-used-col { width: 5.5em; }
.admin-roster th, .admin-roster td {
  padding: .85rem .5rem; vertical-align: top; text-align: start; overflow-wrap: anywhere; border-bottom: 1px solid var(--rule);
}
.admin-roster thead th { background: var(--surface); font: 600 .85rem/1.5 var(--sans); }
.admin-roster tbody th { font-weight: 400; }
.admin-roster td:last-child, .admin-roster th:last-child { text-align: end; }
.admin-email { font-family: var(--mono); }
.admin-stamp { display: block; font-weight: 400; }
.admin-role-mod { color: var(--accent); font-weight: 600; }
.admin-notice { border-top: 2px solid var(--ink); padding-top: 1.2rem; margin: 1.5rem 0 4rem; }
.admin-notice .message { margin-block: 1rem; }
.admin-manual :is(a, button, input, select, h2):focus-visible, .admin-notice button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 52rem) {
  .admin-manual { grid-template-columns: minmax(0, 1fr); gap: 1.7rem; }
  .admin-index { position: static; border-top-width: 1px; }
  .admin-index .kicker { margin-bottom: 0; }
  .admin-index ol { display: flex; flex-wrap: wrap; column-gap: 1.4rem; }
  .admin-index li { border-bottom: 0; }
}
@media (max-width: 36rem) {
  .admin-policy { grid-template-columns: minmax(0, 1fr); }
  .admin-pair { grid-template-columns: minmax(0, 1fr) auto; }
  .admin-manual .field { font-size: 1rem; }
  .admin-roster { font-size: .88rem; }
  .admin-roster .admin-role-col, .admin-roster .admin-used-col { width: 4.8em; }
  .admin-roster th, .admin-roster td { padding: .7rem .2rem; }
}
`;
