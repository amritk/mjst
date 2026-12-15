import { describe, expect, it } from 'vitest'

import type { RulesetFunction } from '../core/types'
import { builtinFunctions } from './index'
import { getBuildValidator, mayUseValidator, preloadValidator } from './validator'

describe('validator', () => {
  it('vouches for every built-in but schema', () => {
    const using = Object.entries(builtinFunctions)
      .filter(([, fn]) => mayUseValidator(fn))
      .map(([name]) => name)
    expect(using).toEqual(['schema'])
  })

  // A custom function may call `schema()` itself, as the OpenAPI and AsyncAPI
  // presets' functions do, so the run cannot skip loading the validator for it.
  it('assumes a custom function may validate', () => {
    const custom: RulesetFunction = () => []
    expect(mayUseValidator(custom)).toBe(true)
  })

  it('loads a validator synchronously without a preload', () => {
    const validator = getBuildValidator()({ type: 'integer' })
    expect(validator(1)).toBe(true)
    expect(validator('1')).toMatchObject({ valid: false })
  })

  it('keeps one validate across a preload and a direct call', async () => {
    const before = getBuildValidator()
    await preloadValidator()
    expect(getBuildValidator()).toBe(before)
  })
})
