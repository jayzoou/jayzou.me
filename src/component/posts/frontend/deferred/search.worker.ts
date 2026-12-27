import { search } from './search'

self.onmessage = ({ data }: MessageEvent<string>) => {
  self.postMessage(search(data))
}
