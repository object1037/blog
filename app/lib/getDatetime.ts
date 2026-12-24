export const getDatetime = (date: number) => {
  const dateStr = date.toString()
  return `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`
}
