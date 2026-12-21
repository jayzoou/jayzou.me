import { initial, lastRound, practice, train } from '../../../../lib/lab/catDoor'

const rows = practice(false)
const rounds = [initial()]
for (let i = 0; i < lastRound; i++) rounds.push(train(rounds[i], rows, 1))
const mixed = train(rounds[0], practice(true), lastRound)
self.postMessage({ rounds, mixed })
