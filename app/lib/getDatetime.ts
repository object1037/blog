export const getDatetime = (date: number) => {
  const dateStr = date.toString()
  return `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`
}

/** Full years from a date like 20250101 until `now` */
export const getYearsSince = (date: number, now: Date) => {
  const today =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
  return Math.max(0, Math.floor((today - date) / 10000))
}
