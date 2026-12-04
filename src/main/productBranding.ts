/** Main-process branding — version comes from Electron app.getVersion() / package.json. */

export function shortAppVersion(full: string): string {
  const parts = String(full || '').trim().split('.');
  if (parts.length < 2) return full || '0.0';
  return `${parts[0]}.${parts[1]}`;
}

export function productTitle(fullVersion: string, baseName = 'Metrika Home'): string {
  const short = shortAppVersion(fullVersion);
  return short ? `${baseName} [${short}]` : baseName;
}
