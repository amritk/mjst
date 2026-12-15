import { describe, expect, it } from 'vitest'

import { fillWhenAbsent } from './fill-when-absent'

describe('fill-when-absent', () => {
  it('uses the default only when the value is undefined', () => {
    expect(fillWhenAbsent('input?.["x"]', '5')).toBe('input?.["x"] === undefined ? 5 : input?.["x"]')
  })

  it('keeps null, unlike nullish coalescing', () => {
    const fill = new Function('input', `return ${fillWhenAbsent('input?.["x"]', '5')}`) as (input: unknown) => unknown
    expect(fill({ x: null })).toBeNull()
    expect(fill({ x: 0 })).toBe(0)
    expect(fill({})).toBe(5)
  })

  it('returns the bare accessor when the default is undefined', () => {
    expect(fillWhenAbsent('_x', 'undefined')).toBe('_x')
  })
})
