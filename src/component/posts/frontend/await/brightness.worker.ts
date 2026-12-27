import { histogram } from './brightness'

self.onmessage = ({ data }: MessageEvent<Uint8ClampedArray>) => {
  self.postMessage(histogram(data))
}
