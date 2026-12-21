import type { VideoCardData } from './getVideos'

export function videoCaption({ title, description }: Pick<VideoCardData, 'title' | 'description'>) {
  const prefix = title.replace(/…$/, '').trim()
  const text = description?.trim() ?? ''
  if (!prefix || !text.startsWith(prefix)) return text
  const rest = text.slice(prefix.length)
  return !rest || /^\s/.test(rest) ? rest.trim() : text
}
