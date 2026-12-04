/** Windows titleBarOverlay aligned with renderer --titlebar-bg. */

export type TitleBarOverlayColors = { color: string; symbolColor: string };

/** Solid strip under caption buttons — matches CSS --titlebar-bg. */
export const TITLEBAR_SOLID_BY_THEME: Record<string, TitleBarOverlayColors> = {
  light: { color: '#ffd83d', symbolColor: '#2a2a2a' },
  dark: { color: '#3a3a30', symbolColor: '#ffd83d' },
  oled: { color: '#000000', symbolColor: '#ffd83d' },
};

export const DEFAULT_TITLEBAR_OVERLAY: TitleBarOverlayColors = TITLEBAR_SOLID_BY_THEME.dark;

const LEGACY: Record<string, string> = {
  '1c-light': 'light',
  '1c-dark': 'dark',
  aurora: 'dark',
  graphite: 'dark',
  auto: 'dark',
};

export function resolveTitleBarOverlay(theme: string | null | undefined): TitleBarOverlayColors {
  const raw = String(theme || '').trim();
  const key = LEGACY[raw] || raw;
  return TITLEBAR_SOLID_BY_THEME[key] || DEFAULT_TITLEBAR_OVERLAY;
}

/**
 * Transparent overlay fill so the HTML .title-bar paints under min/max/close.
 * Avoids Windows keeping a stale system/accent (blue) strip on the caption buttons.
 */
export function titleBarOverlayOptions(theme?: string | null) {
  const next = resolveTitleBarOverlay(theme);
  return {
    color: '#00000000',
    symbolColor: next.symbolColor,
    height: 32 as const,
  };
}

export function titleBarWindowBackground(theme?: string | null): string {
  return resolveTitleBarOverlay(theme).color;
}
