import { expect, test } from 'vitest'
import { getYearsSince } from './getDatetime'

test.each([
  [20250601, 0],
  [20241226, 0],
  [20241225, 1],
  [20230701, 2],
  // Leap years do not shift the anniversary
  [20041225, 21],
  [20260101, 0],
])('counts full years since %i', (date, years) => {
  expect(getYearsSince(date, new Date(2025, 11, 25))).toBe(years)
})
