import { describe, expect, it } from 'vitest'
import { videoCaption } from '../../src/app/(frontend)/videos/video-caption'

describe('video captions', () => {
  it('keeps only the additional text after the title', () => {
    expect(videoCaption({ title: 'Туя Брабант', description: 'Туя Брабант\nДеревня Обчак' })).toBe(
      'Деревня Обчак',
    )
    expect(videoCaption({ title: 'Туя Брабант…', description: 'Туя Брабант и другие сорта' })).toBe(
      'и другие сорта',
    )
  })

  it('omits empty and repeated captions', () => {
    expect(videoCaption({ title: 'Торф' })).toBe('')
    expect(videoCaption({ title: 'Торф', description: 'Торф' })).toBe('')
  })

  it('preserves independent text and partial word matches', () => {
    expect(videoCaption({ title: 'Торф', description: 'Торфяной грунт' })).toBe('Торфяной грунт')
    expect(videoCaption({ title: 'Торф', description: 'Летняя посадка' })).toBe('Летняя посадка')
  })
})
