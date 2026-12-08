/**
 * The page's markup without the whitespace of its template, so a test can look for
 * `<dt>Entorno</dt><dd>production</dd>` however the template is laid out.
 */
export const compactHtml = (html: string) =>
  html.replace(/\s+/g, " ").replace(/ >/g, ">").replace(/> </g, "><");

/** The same response, with its body compacted when it is a page. */
export async function withCompactHtml(response: Response | Promise<Response>): Promise<Response> {
  const res = await response;
  if (!res.headers.get("content-type")?.includes("text/html")) return res;
  return new Response(compactHtml(await res.text()), res);
}
