export interface Ring { cols: number; rows: number }
export interface Cell { col: number; row: number }

/** Number of cells around the edge of a cols × rows grid. */
export const ringSize = ({ cols, rows }: Ring): number => 2 * (cols + rows) - 4

/** Grid cell (1-based) of a board space, walking clockwise from the top-left corner. */
export function ringCell(index: number, { cols, rows }: Ring): Cell {
  if (index < cols) return { col: index + 1, row: 1 }
  let i = index - cols
  if (i < rows - 1) return { col: cols, row: i + 2 }
  i -= rows - 1
  if (i < cols - 1) return { col: cols - 1 - i, row: rows }
  i -= cols - 1
  return { col: 1, row: rows - 1 - i }
}

/** Ring shapes whose edge holds exactly the spaces of each track. */
export const BOARD_RINGS = {
  rat_race: { wide: { cols: 13, rows: 9 }, narrow: { cols: 9, rows: 13 } },
  fast_track: { wide: { cols: 8, rows: 6 }, narrow: { cols: 5, rows: 9 } },
} satisfies Record<string, { wide: Ring; narrow: Ring }>

/** Two-digit space number shown on the board: index 0 is "01". */
export const spaceNumber = (index: number): string => String(index + 1).padStart(2, '0')
