export type Panel = 'edit' | 'condition' | 'ledger' | 'in' | 'out' | 'move';

export function offsetFor(panel: Panel | 'card', index: number) {
  const base = { card: 0, edit: 36, condition: 56, ledger: 72, in: 48, out: 48, move: 48 }[panel] || 0;
  return {
    x: Math.max(24, Math.round(window.innerWidth / 2 - 320) + base + index * 18),
    y: Math.max(88, Math.round(window.innerHeight * 0.1) + base + index * 12),
  };
}

export const ITEM_TYPE_RU: Record<string, string> = {
  product: 'Товар',
  service: 'Услуга',
  pack: 'Упаковка',
  set: 'Набор',
  kit: 'Комплект',
};

export function isBomType(t: string) {
  return ['pack', 'set', 'kit'].includes(String(t || ''));
}

export function bomSectionTitle(t: string) {
  return t === 'pack' ? 'Состав упаковки' : t === 'set' ? 'Состав набора' : 'Состав комплекта';
}