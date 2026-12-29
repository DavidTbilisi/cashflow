import type { ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
}

export function ChartCard({ title, children }: Props) {
  return (
    <section className="min-w-0 rounded-[8px] border border-[#CAD4BE] bg-card p-4">
      <h3 className="mb-3 text-[14px] font-semibold">{title}</h3>
      {children}
    </section>
  )
}
