/** Product themes: yellow accent only. Stored ids: auto | light | dark | oled. */

export const THEME_IDS = ['auto', 'light', 'dark', 'oled'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type ResolvedThemeId = 'light' | 'dark' | 'oled';

export const ALLOWED_THEMES = new Set<string>(THEME_IDS);

/** Legacy saved values → current ids. */
export const THEME_ALIASES: Record<string, ThemeId> = {
  '1c-light': 'light',
  '1c-dark': 'dark',
  graphite: 'dark',
  aurora: 'dark',
  base: 'light',
  blue: 'light',
  'blue-light': 'light',
  'blue-dark': 'dark',
};

export function normalizeThemeId(raw: string | null | undefined): ThemeId {
  const value = String(raw || '').trim();
  const mapped = THEME_ALIASES[value] || value;
  return ALLOWED_THEMES.has(mapped) ? (mapped as ThemeId) : 'dark';
}

export function systemPrefersDark(): boolean {
  try {
    return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
  } catch {
    return true;
  }
}

/** Resolve auto → light/dark; oled/light/dark pass through. */
export function resolveTheme(theme: string | null | undefined): ResolvedThemeId {
  const id = normalizeThemeId(theme);
  if (id === 'auto') return systemPrefersDark() ? 'dark' : 'light';
  return id;
}

export function isDarkResolved(resolved: ResolvedThemeId): boolean {
  return resolved === 'dark' || resolved === 'oled';
}

export const THEME_OPTIONS: { id: ThemeId; labelKey: string }[] = [
  { id: 'auto', labelKey: 'themeAuto' },
  { id: 'light', labelKey: 'themeLight' },
  { id: 'dark', labelKey: 'themeDark' },
  { id: 'oled', labelKey: 'themeOled' },
];
