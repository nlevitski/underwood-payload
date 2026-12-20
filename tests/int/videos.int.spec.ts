import { describe, it, expect } from 'vitest'
import { videoSource } from '@/lib/video-source'

describe('public video links', () => {
  it('removes tracking and the optional account prefix from Instagram links', () => {
    expect(
      videoSource('https://instagram.com/underwood_by/reel/ABC_d-123/?igsh=abc#share'),
    ).toEqual({
      platform: 'instagram',
      label: 'Instagram',
      url: 'https://www.instagram.com/reel/ABC_d-123/',
      embed: 'https://www.instagram.com/reel/ABC_d-123/embed/',
    })
    expect(videoSource('https://www.instagram.com/p/ABC123/')?.embed).toBe(
      'https://www.instagram.com/p/ABC123/embed/',
    )
  })
  it('preserves the full decimal post ID without rounding', () => {
    expect(
      videoSource('https://www.tiktok.com/@underwood.by/video/6718335390845095173?lang=ru')?.embed,
    ).toBe('https://www.tiktok.com/player/v1/6718335390845095173')
  })
  it.each([
    'https://www.instagram.com.evil.example/reel/ABC123/',
    'https://evil.example@www.instagram.com/reel/ABC123/',
    'http://www.instagram.com/reel/ABC123/',
    'https://www.instagram.com/underwood_by/',
    'https://www.tiktok.com/@underwood.by/video/invalid',
    'https://vm.tiktok.com/short/',
    'https://www.instagram.com/reel/%22%3Escript/',
    'javascript:alert(1)',
    '<iframe src="https://www.tiktok.com"></iframe>',
  ])('rejects invalid or ambiguous input %s', (value) => {
    expect(videoSource(value)).toBeNull()
  })
})
