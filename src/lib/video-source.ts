export type Platform = 'instagram' | 'tiktok'

export type VideoSource = {
  platform: Platform
  label: 'Instagram' | 'TikTok'
  url: string
  embed: string
}

// Construct both links from the public post ID. Never embed arbitrary editor HTML.
export function videoSource(value: unknown): VideoSource | null {
  if (typeof value !== 'string') return null
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
  const domain = url.hostname.replace(/^www\./, '')
  if (domain === 'instagram.com') {
    const post = /^\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]{4,64})\/?$/.exec(url.pathname)
    if (!post) return null
    const base = `https://www.instagram.com/${post[1] === 'reels' ? 'reel' : post[1]}/${post[2]}/`
    return { platform: 'instagram', label: 'Instagram', url: base, embed: base + 'embed/' }
  }
  if (domain === 'tiktok.com') {
    const post = /^\/@([\w.]{1,32})\/video\/(\d{10,22})\/?$/.exec(url.pathname)
    if (!post) return null
    return {
      platform: 'tiktok',
      label: 'TikTok',
      url: `https://www.tiktok.com/@${post[1]}/video/${post[2]}`,
      embed: `https://www.tiktok.com/player/v1/${post[2]}`,
    }
  }
  return null
}
