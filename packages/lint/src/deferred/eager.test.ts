import * as validators from '@amritk/runtime-validators'
import * as yaml from '@amritk/yaml'
import { describe, expect, it } from 'vitest'

import { loadValidatorsSync, loadYamlSync } from './eager'
import * as lazy from './lazy'

describe('eager', () => {
  it('returns the statically imported modules', () => {
    expect(loadValidatorsSync()).toBe(validators)
    expect(loadYamlSync()).toBe(yaml)
  })

  // Whichever loader a runtime picks, the code built on it must find the same API.
  it('exposes the same API as the lazy loaders', () => {
    expect(Object.keys(loadValidatorsSync()).sort()).toEqual(Object.keys(lazy.loadValidatorsSync()).sort())
    expect(Object.keys(loadYamlSync()).sort()).toEqual(Object.keys(lazy.loadYamlSync()).sort())
  })
})
