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
`;
