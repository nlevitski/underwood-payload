export function videoCopy(caption: string, time: number) {
  const description = caption
    .replace(/https?:\/\/\S+|(?:^|\s)[#@][\p{L}\p{N}_\.]+/gu, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\r?\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 1200)
  const line = description
    .split(/\n|(?<=[.!?])\s/)
    .map((s) => s.replace(/^[^\p{L}\p{N}]+/u, '').trim())
    .find((s) => /\p{L}/u.test(s))
  const title = line
    ? line.length > 80
      ? line.slice(0, 79).replace(/\s+\S*$/, '') + '…'
      : line
    : 'В питомнике Underwood · ' +
      new Date(time).toLocaleDateString('ru-RU', { timeZone: 'Europe/Minsk' })
  return { title, description }
}
