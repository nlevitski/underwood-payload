export function videoCopy(caption: string, time: number) {
  const description = caption
    .replace(/https?:\/\/\S+|#[\p{L}\p{M}\p{N}_]+|(?<![\p{L}\p{N}._])@[\w.]+/gu, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\r?\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .replace(/^(?:[+•\s]+)$/u, '')
    .slice(0, 1200)
  const line = description
    .split(/\n|(?<=[.!?])\s|[‼❗]|\s+находимся\s+в\s+/iu)
    .map((s) => s.replace(/^[^\p{L}\p{N}]+/u, '').trim())
    .find((s) => /\p{L}/u.test(s))
    ?.replace(/^(\p{L}+)\s+\1$/iu, '$1')
  const title = line
    ? line.length > 80
      ? line.slice(0, 79).replace(/\s+\S*$/, '').replace(/[,;:\s]+$/, '') + '…'
      : line
    : 'В питомнике Underwood · ' +
      new Date(time).toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk' })
  return { title, description }
}
