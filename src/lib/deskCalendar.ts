export const festivalNames = {
  newYear: '元旦', spring: '春节', qingming: '清明节', labour: '劳动节',
  dragon: '端午节', moon: '中秋节', national: '国庆节',
}
export const specialNames = { christmas: '圣诞节', birthday: '阿橘生日', blog: '博客周年' }
type Festival = keyof typeof festivalNames
type Special = keyof typeof specialNames
type Schedule = {
  breaks: [Festival, number, number][]
  makeup: number[]
}

// MMDD ranges are inclusive. Use the published State Council arrangements,
// not an inferred long weekend. Sources and annual maintenance in docs/architecture.md.
const schedules: Partial<Record<number, Schedule>> = {
  2025: {
    breaks: [
      ['newYear', 101, 101], ['spring', 128, 204], ['qingming', 404, 406], ['labour', 501, 505],
      ['dragon', 531, 602], ['national', 1001, 1008], ['moon', 1006, 1006],
    ],
    makeup: [126, 208, 427, 928, 1011],
  },
  2026: {
    breaks: [
      ['newYear', 101, 103], ['spring', 215, 223], ['qingming', 404, 406], ['labour', 501, 505],
      ['dragon', 619, 621], ['moon', 925, 927], ['national', 1001, 1007],
    ],
    makeup: [104, 214, 228, 509, 920, 1010],
  },
  2027: {
    breaks: [
      ['newYear', 101, 103], ['spring', 205, 213], ['qingming', 403, 405], ['labour', 501, 505],
      ['dragon', 609, 609], ['moon', 915, 915], ['national', 1001, 1007],
    ],
    makeup: [131, 214, 508, 926, 1009],
  },
}

// Until a schedule is published, decorate only the festival dates. Lunar and
// solar-term dates from the Hong Kong Observatory, no assumed makeup days.
const festivalDates: Partial<Record<number, Schedule['breaks']>> = {
  2028: [['spring', 125, 128], ['qingming', 404, 404], ['dragon', 528, 528], ['moon', 1003, 1003]],
  2029: [['spring', 212, 215], ['qingming', 404, 404], ['dragon', 616, 616], ['moon', 922, 922]],
  2030: [['spring', 202, 205], ['qingming', 405, 405], ['dragon', 605, 605], ['moon', 912, 912]],
}
const fixed: Schedule['breaks'] = [['newYear', 101, 101], ['labour', 501, 502], ['national', 1001, 1003]]

// Root commit ca3b0db, 2025-03-30 15:37 +08:00. Shallow builds need no Git access.
const founded = '2025-03-30'
export function deskCalendar(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  const md = month * 100 + date
  const schedule = schedules[year]
  const ranges = schedule?.breaks ?? [...fixed, ...(festivalDates[year] ?? [])]
  const festivals = ranges.filter(([, start, end]) => start <= md && md <= end).map(([name]) => name)
  const makeup = schedule?.makeup.includes(md) ?? false
  const weekend = day !== '' && [0, 6].includes(new Date(day).getUTCDay())
  const kind = makeup ? 'makeup' : festivals.length ? 'holiday' : weekend ? 'weekend' : 'weekday'
  const years = day > founded && day.slice(5) === founded.slice(5) ? year - Number(founded.slice(0, 4)) : 0
  const special: Special | undefined = md === 217 ? 'birthday' : years ? 'blog' : md === 1225 ? 'christmas' : undefined
  return { kind, festivals, special, years, scheduled: !!schedule, casual: weekend && !makeup }
}

export type DeskCalendar = ReturnType<typeof deskCalendar>
