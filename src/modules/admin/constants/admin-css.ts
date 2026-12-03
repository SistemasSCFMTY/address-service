/** The admin area's whole stylesheet, served by the Worker at /admin/assets/admin.css. */
export const ADMIN_CSS = `
:root {
  --ink: #1b1f24;
  --muted: #57606a;
  --line: #d0d7de;
  --surface: #ffffff;
  --page: #f6f8fa;
  --accent: #0b5cad;
  --accent-ink: #ffffff;
  --danger: #a40e26;
  --danger-surface: #ffebe9;
  --success: #116329;
  --success-surface: #dafbe1;
  --warning: #6f4400;
  --warning-surface: #fff8c5;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
}
*, *::before, *::after { box-sizing: border-box; }
html { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; line-height: 1.5; color: var(--ink); background: var(--page); }
body { margin: 0; min-height: 100vh; }
a { color: var(--accent); }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.skip-link { position: absolute; left: -999px; top: 0; padding: 0.5rem 1rem; background: var(--surface); }
.skip-link:focus { left: 0; }
.site-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1.5rem; padding: 0.75rem 1.5rem; background: var(--surface); border-bottom: 1px solid var(--line); }
.site-name { margin: 0; font-size: 1rem; font-weight: 600; }
.site-nav { display: flex; align-items: center; gap: 1.25rem; }
.site-nav form { margin: 0; }
main { max-width: 60rem; margin: 0 auto; padding: 2rem 1.5rem; }
main.narrow { max-width: 24rem; }
h1 { margin: 0 0 1.25rem; font-size: 1.5rem; line-height: 1.25; }
.card { padding: 1.5rem; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; }
.field { margin-bottom: 1rem; }
label { display: block; margin-bottom: 0.25rem; font-weight: 600; }
input[type="email"], input[type="password"], input[type="text"], select { width: 100%; padding: 0.5rem 0.625rem; font: inherit; color: inherit; background: var(--surface); border: 1px solid #8c959f; border-radius: 6px; }
button { padding: 0.5rem 1rem; font: inherit; font-weight: 600; color: var(--accent-ink); background: var(--accent); border: 1px solid var(--accent); border-radius: 6px; cursor: pointer; }
button:hover { background: #094a8c; }
button.block { width: 100%; }
button.link { padding: 0; font-weight: 400; color: var(--accent); background: none; border: 0; text-decoration: underline; }
button.link:hover { background: none; }
.alert { margin: 0 0 1rem; padding: 0.75rem 1rem; color: var(--danger); background: var(--danger-surface); border: 1px solid var(--danger); border-radius: 6px; }
.muted { color: var(--muted); }
main.wide { max-width: 76rem; }
p { margin: 0 0 1rem; }
.card > :last-child, .form > :last-child { margin-bottom: 0; }
.lead { max-width: 40rem; color: var(--muted); }
.card + p { margin-top: 1.25rem; }
.form { max-width: 40rem; }
.page-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem 1.5rem; margin-bottom: 1.25rem; }
.page-head h1 { margin: 0; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
a.button { display: inline-block; padding: 0.5rem 1rem; font-weight: 600; color: var(--accent-ink); background: var(--accent); border: 1px solid var(--accent); border-radius: 6px; text-decoration: none; }
a.button:hover { background: #094a8c; }
a.button.secondary { color: var(--accent); background: var(--surface); }
a.button.secondary:hover { background: #eaf2fb; }
a.button.danger { color: var(--danger); background: var(--surface); border-color: var(--danger); }
a.button.danger:hover { background: var(--danger-surface); }
button.danger { background: var(--danger); border-color: var(--danger); }
button.danger:hover { background: #7d0a1d; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; }
td .actions .button { padding: 0.25rem 0.625rem; font-size: 0.875rem; white-space: nowrap; }
.notice { margin: 0 0 1rem; padding: 0.75rem 1rem; color: var(--success); background: var(--success-surface); border: 1px solid var(--success); border-radius: 6px; }
.warning { margin: 0 0 1.25rem; padding: 0.75rem 1rem; color: var(--warning); background: var(--warning-surface); border: 1px solid #9a6700; border-radius: 6px; }
fieldset { min-width: 0; margin-left: 0; margin-right: 0; padding: 0; border: 0; }
legend { margin-bottom: 0.25rem; padding: 0; font-weight: 600; }
.optional { font-weight: 400; color: var(--muted); }
.hint { margin: 0 0 0.375rem; font-size: 0.875rem; color: var(--muted); }
.choice { display: grid; grid-template-columns: auto 1fr; column-gap: 0.5rem; align-items: baseline; margin-bottom: 0.375rem; }
.choice label { margin: 0; font-weight: 400; }
.choice .hint { grid-column: 2; margin: 0; }
input[type="radio"] { width: 1rem; height: 1rem; margin: 0; accent-color: var(--accent); }
input[aria-invalid="true"] { border-color: var(--danger); border-width: 2px; }
.field-error { margin: 0.25rem 0 0; font-size: 0.875rem; font-weight: 600; color: var(--danger); }
code { font-family: var(--mono); font-size: 0.875em; }
.token { overflow-wrap: anywhere; user-select: all; }
.secret { display: block; padding: 0.625rem 0.75rem; font-size: 1rem; background: var(--page); border: 1px solid var(--line); border-radius: 6px; }
dl { margin: 0 0 1rem; }
dt { margin-bottom: 0.25rem; font-weight: 600; }
dd { margin: 0 0 1rem; }
.summary { display: grid; grid-template-columns: max-content 1fr; gap: 0.25rem 1rem; }
.summary dt, .summary dd { margin: 0; }
.table-wrap { overflow-x: auto; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 0.75rem 1rem; text-align: left; vertical-align: top; }
thead th { font-size: 0.875rem; color: var(--muted); white-space: nowrap; border-bottom: 1px solid var(--line); }
tbody th { font-weight: 600; }
tbody + tbody tr:first-child > *, tbody tr + tr > * { border-top: 1px solid var(--line); }
.detail { display: block; font-size: 0.875rem; font-weight: 400; color: var(--muted); }
code.detail { font-size: 0.8125rem; }
.key-version, time { white-space: nowrap; }
.badge { display: inline-block; padding: 0 0.5rem; font-size: 0.8125rem; font-weight: 600; border: 1px solid; border-radius: 999px; }
.badge-active { color: var(--success); background: var(--success-surface); }
.badge-revoked { color: var(--danger); background: var(--danger-surface); }
@media (min-width: 48.0625rem) {
  td .token { white-space: nowrap; }
}
/* Narrow screens: each user becomes a card, each cell a labelled line. */
@media (max-width: 48rem) {
  .table-wrap { overflow: visible; background: none; border: 0; }
  table, tbody, tr, th, td { display: block; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  tbody { margin-bottom: 1rem; padding: 0.5rem 0; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; }
  th, td { padding: 0.375rem 1rem; }
  tbody + tbody tr:first-child > *, tbody tr + tr > * { border-top: 0; }
  tbody tr + tr { margin-top: 0.5rem; padding-top: 0.5rem; border-top: 1px solid var(--line); }
  td[data-label]::before { content: attr(data-label); display: block; font-size: 0.8125rem; font-weight: 600; color: var(--muted); }
  td .actions { margin-top: 0.25rem; }
}
@media (max-width: 40rem) {
  .site-header, main { padding-left: 1rem; padding-right: 1rem; }
  .summary { grid-template-columns: 1fr; }
  .summary dd { margin-bottom: 0.5rem; }
}
`;
