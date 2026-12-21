const files = 'ABCDEFGH'
export function square(index: number) {
  return files[index % 8] + (Math.floor(index / 8) + 1)
}

function captures(board: number[], place: number, turn: number) {
  if (board[place]) return []
  const flipped: number[] = []
  for (const dx of [-1, 0, 1]) {
    for (const dy of [-1, 0, 1]) {
      if (!dx && !dy) continue
      const line: number[] = []
      let x = place % 8 + dx
      let y = Math.floor(place / 8) + dy
      while (x >= 0 && x < 8 && y >= 0 && y < 8) {
        const index = 8 * y + x
        if (board[index] !== -turn) {
          if (board[index] === turn) flipped.push(...line)
          break
        }
        line.push(index)
        x += dx
        y += dy
      }
    }
  }
  return flipped
}

// Only the opening is explored here. All branches have legal moves at every ply.
export function opening(moves: readonly string[]) {
  const board = Array<number>(64).fill(0)
  board[27] = board[36] = -1
  board[28] = board[35] = 1
  let turn = 1
  let flipped: number[] = []
  for (const move of moves) {
    const place = files.indexOf(move[0]) + 8 * (Number(move[1]) - 1)
    flipped = captures(board, place, turn)
    if (!flipped.length) throw new Error('Invalid move ' + move)
    for (const index of [place, ...flipped]) board[index] = turn
    turn = -turn
  }
  const options = board.flatMap((_, i) => captures(board, i, turn).length ? [square(i)] : [])
  return { board, turn, flipped, options }
}
