/**
 * Only allow redirects to a path on this site. Browsers read "\\" as "/" and drop
 * tabs and newlines, so "/\\evil.com" would otherwise leave the site.
 */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  return next && /^\/(?!\/)[^\\\u0000-\u001f]*$/.test(next) ? next : fallback;
}
