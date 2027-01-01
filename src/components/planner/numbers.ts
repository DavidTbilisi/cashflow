import { createContext, useContext } from 'react'
import type { PlannerSettings } from '../../domain/planner/data'
import { usePlannerStore } from '../../store/plannerStore'

/** Set around an example, which is measured against its own numbers and not the player's. */
export const ExampleNumbers = createContext<PlannerSettings | null>(null)

export function useNumbers(): PlannerSettings {
  const own = usePlannerStore((s) => s.settings)
  return useContext(ExampleNumbers) ?? own
}
