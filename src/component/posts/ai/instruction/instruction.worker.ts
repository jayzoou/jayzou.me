import { trainCode } from '../../../../lib/lab/codeLesson'
import { trainAssistant } from '../../../../lib/lab/checkout'
import { prompt, read, rounds, train } from '../../../../lib/lab/attention'
import { practice } from '../../../../lib/lab/instruction'

const frozen = train()[rounds]
self.postMessage({
  ...trainAssistant(),
  code: trainCode(),
  readers: [0, 1].map(clue => read(frozen, prompt(clue)).probabilities),
  normal: practice(),
  reversed: practice(true),
})
