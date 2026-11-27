type Focus = { value: string; focusIndex: number; caret: number }

function grid(value: string): string[][] {
  if (value === '') return [['']]
  const rows = value.split('\n').map((row) => {
    const cells = row.split(' | ')
    return cells.length > 0 ? cells : ['']
  })
  return rows.length > 0 ? rows : [['']]
}

function pack(rows: string[][]): string {
  return rows.map((row) => row.join(' | ')).join('\n')
}

function locate(rows: string[][], index: number): { row: number; col: number } {
  let cursor = 0
  for (let row = 0; row < rows.length; row += 1) {
    if (index < cursor + rows[row].length) return { row, col: index - cursor }
    cursor += rows[row].length
  }
  const row = rows.length - 1
  return { row, col: Math.max(rows[row].length - 1, 0) }
}

function flatIndex(rows: string[][], row: number, col: number): number {
  let index = 0
  for (let current = 0; current < row; current += 1) index += rows[current].length
  return index + col
}

export function splitPipe(value: string, index: number, caret: number, place: 'right' | 'below' = 'below'): Focus {
  const rows = grid(value)
  const { row, col } = locate(rows, index)
  const text = rows[row][col] ?? ''
  const at = Math.max(0, Math.min(caret, text.length))
  const head = text.slice(0, at)
  const tail = text.slice(at)
  if (place === 'right') {
    rows[row].splice(col, 1, head, tail)
    return { value: pack(rows), focusIndex: flatIndex(rows, row, col + 1), caret: 0 }
  }
  rows[row][col] = head
  const nextRow = Array.from({ length: col + 1 }, () => '')
  nextRow[col] = tail
  rows.splice(row + 1, 0, nextRow)
  return { value: pack(rows), focusIndex: flatIndex(rows, row + 1, col), caret: 0 }
}

export function joinPipe(value: string, index: number): Focus | null {
  const rows = grid(value)
  const { row, col } = locate(rows, index)
  if (col > 0) {
    const caret = rows[row][col - 1].length
    rows[row].splice(col - 1, 2, `${rows[row][col - 1]}${rows[row][col]}`)
    return { value: pack(rows), focusIndex: flatIndex(rows, row, col - 1), caret }
  }
  if (row === 0 || rows[row].length !== 1 || rows[row][0] !== '') return null
  rows.splice(row, 1)
  const previous = rows[row - 1]
  const focusCol = previous.length - 1
  return { value: pack(rows), focusIndex: flatIndex(rows, row - 1, focusCol), caret: previous[focusCol].length }
}

export function replacePipe(value: string, index: number, text: string): Focus {
  const rows = grid(value)
  const { row, col } = locate(rows, index)
  const lines = text.split(/\r?\n/)
  rows[row][col] = lines[0] ?? ''
  if (lines.length > 1) rows.splice(row + 1, 0, ...lines.slice(1).map((line) => [line]))
  const focusRow = row + lines.length - 1
  const focusCol = rows[focusRow].length - 1
  return { value: pack(rows), focusIndex: flatIndex(rows, focusRow, focusCol), caret: rows[focusRow][focusCol].length }
}
