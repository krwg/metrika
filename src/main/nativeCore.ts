/**
 * Optional Rust core via napi-rs.
 * Default engine is TypeScript; set METRIKA_CORE_ENGINE=rust or setting core.engine=rust.
 */

export type CoreEngine = 'ts' | 'rust';

type NativeAddon = {
  ping: () => string;
  normalizeQty: (value: number, decimalPlaces?: number | null) => number;
  engineId: () => string;
};

let cached: NativeAddon | null | undefined;
let loadError: string | null = null;

function tryLoadAddon(): NativeAddon | null {
  if (cached !== undefined) return cached;
  try {
    // Built artifact: crates/metrika-napi (napi --platform loader)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('../../crates/metrika-napi') as NativeAddon;
    if (typeof mod?.ping !== 'function' || typeof mod?.normalizeQty !== 'function') {
      throw new Error('metrika-napi exports missing ping/normalizeQty');
    }
    cached = mod;
    loadError = null;
    return cached;
  } catch (error) {
    cached = null;
    loadError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

export function getNativeLoadError(): string | null {
  tryLoadAddon();
  return loadError;
}

export function isNativeCoreAvailable(): boolean {
  return tryLoadAddon() != null;
}

export function resolveCoreEngine(preferred?: string | null): CoreEngine {
  const raw = String(preferred || process.env.METRIKA_CORE_ENGINE || 'ts').trim().toLowerCase();
  if (raw === 'rust') {
    if (tryLoadAddon()) return 'rust';
    console.warn('[Metrika] core.engine=rust but native addon missing; falling back to ts:', loadError);
    return 'ts';
  }
  return 'ts';
}

export function nativePing(): { ok: boolean; value?: string; error?: string; engine: CoreEngine } {
  const addon = tryLoadAddon();
  if (!addon) {
    return { ok: false, error: loadError || 'native addon not built', engine: 'ts' };
  }
  try {
    return { ok: true, value: addon.ping(), engine: 'rust' };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      engine: 'ts',
    };
  }
}

export function normalizeQtyViaEngine(
  value: number,
  decimalPlaces: number,
  engine: CoreEngine,
  tsFallback: (value: any, decimalPlaces?: number) => number,
): number {
  if (engine === 'rust') {
    const addon = tryLoadAddon();
    if (addon) {
      try {
        return addon.normalizeQty(Number(value), decimalPlaces);
      } catch (error) {
        console.warn('[Metrika] rust normalizeQty failed, using ts:', error);
      }
    }
  }
  return tsFallback(value, decimalPlaces);
}

/** Soft probe for main startup — never throws. */
export function logNativeCoreStatus() {
  const addon = tryLoadAddon();
  if (addon) {
    try {
      console.log(`[Metrika] native core ready: ping=${addon.ping()} engine=${addon.engineId()}`);
    } catch (error) {
      console.warn('[Metrika] native core loaded but ping failed:', error);
    }
  } else {
    console.log('[Metrika] native core not loaded (optional):', loadError || 'not built');
  }
}
