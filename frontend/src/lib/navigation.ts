/**
 * A full page load in place of the current page. Use it after the sign-in cookie
 * changes, so middleware reads the new cookie and no prefetched redirect is reused.
 */
export function reloadTo(path: string) {
  window.location.replace(path);
}
