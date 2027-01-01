/** The picture for each principle, from `src/assets/rules/<principle id>.webp`. */
const FILES = import.meta.glob<string>('../assets/rules/*.webp', { eager: true, query: '?url', import: 'default' })

const ART: Record<string, string> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]),
)

export function principleArt(principleId: string): string | undefined {
  return ART[principleId]
}
