import { useState, type ComponentProps } from 'react'
import MediaPreview from './MediaPreview'

export default function ArticleImage({ alt, src, style, ...image }: ComponentProps<'img'>) {
  const [preview, setPreview] = useState<{ src: string; trigger: HTMLButtonElement }>()
  if (!src || !alt) return <img {...image} src={src} alt={alt} style={style} loading={image.loading ?? 'lazy'} decoding={image.decoding ?? 'async'} />
  return <>
    <button type="button" className="article-image" style={style} aria-label={`放大：${alt}`} onClick={event => {
      const element = event.currentTarget.querySelector('img')
      setPreview({ src: element?.currentSrc || src, trigger: event.currentTarget })
    }}>
      <img {...image} src={src} alt={alt} loading={image.loading ?? 'lazy'} decoding={image.decoding ?? 'async'} />
      <span className="article-image-zoom" aria-hidden="true">放大</span>
    </button>
    {preview && <MediaPreview {...preview} label={alt} onClose={() => setPreview(undefined)} />}
  </>
}
