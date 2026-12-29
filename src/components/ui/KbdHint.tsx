export function KbdHint({ k }: { k: string }) {
  return (
    <kbd className="ml-1.5 hidden rounded-[4px] border border-current px-1.5 align-middle font-data text-[11px] font-medium leading-[1.5] opacity-60 md:inline-block">
      {k}
    </kbd>
  )
}
