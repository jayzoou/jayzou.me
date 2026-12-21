import { trainContinuation } from '../../../../lib/lab/continuation'

const rounds: Float64Array[] = []
trainContinuation(weights => rounds.push(weights))
self.postMessage(rounds)
