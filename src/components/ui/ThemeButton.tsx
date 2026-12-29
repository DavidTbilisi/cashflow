import { useThemeStore } from '../../theme'

const SUN = 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'
const MOON = 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'

/** Switches between light and dark. A mouse click also drops focus, so Enter goes back to playing the turn. */
export function ThemeButton() {
  const { dark, toggle } = useThemeStore()
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button
      onClick={(e) => { if (e.detail > 0) e.currentTarget.blur(); toggle() }}
      aria-label={label}
      title={label}
      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md text-seafoam hover:bg-sage"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
        <path d={dark ? SUN : MOON} />
      </svg>
    </button>
  )
}
