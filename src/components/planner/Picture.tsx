import { principleArt } from '../../utils/principleArt'

/** The picture for each example business, from `src/assets/examples/<example id>.webp`. */
const EXAMPLES = import.meta.glob<string>('../../assets/examples/*.webp', { eager: true, query: '?url', import: 'default' })

/** A Codex picture or an example's own, on its light plate. It repeats what the words beside it say, so it has no text of its own. */
export function Picture({ art, className }: { art: string; className: string }) {
  return (
    <span className={`flex flex-shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-plate p-1.5 ${className}`}>
      <img src={principleArt(art) ?? EXAMPLES[`../../assets/examples/${art}.webp`]} alt="" loading="lazy" className="max-h-full max-w-full mix-blend-multiply" />
    </span>
  )
}
