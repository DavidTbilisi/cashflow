import type { PrincipleCategory } from '../domain/data/principles'

/** Returns the CSS colour variable for a signed financial value. */
export function valueColor(n: number): string {
  if (n > 0) return 'var(--color-seafoam)'
  if (n < 0) return 'var(--color-flame)'
  return 'var(--color-fog)'
}

/** Returns a colour for the Freedom Gauge bar based on pct (0–100+). */
export function gaugeColor(pct: number): string {
  if (pct >= 100) return 'var(--color-seafoam)'
  if (pct >= 50) return 'var(--color-honey)'
  return 'var(--color-flame)'
}

/** Topic colours, shared by the Wealth Codex and its practice decisions. */
export const CATEGORY_ACCENT: Record<PrincipleCategory, string> = {
  foundations: '#537753',
  mindset: '#A77046',
  saving: '#57816D',
  investing: '#53778D',
  debt: '#AA634E',
  earning: '#8577A0',
  business: '#997F42',
}
