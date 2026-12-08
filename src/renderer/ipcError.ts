/** Strip Electron IPC wrapper from invoke() failures. */
export function ipcErrorMessage(err: unknown, fallback = ''): string {
  const raw = String((err as any)?.message || err || '').trim();
  if (!raw) return fallback;
  const m = raw.match(/Error invoking remote method '[^']+':\s*(?:Error:\s*)?([\s\S]+)$/i);
  const text = (m?.[1] || raw).trim();
  return text.replace(/^Error:\s*/i, '').trim() || fallback;
}
