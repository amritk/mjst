import { describe, expect, it } from 'vitest'

import { loadValidatorsSync, loadYamlSync } from './lazy'

// The lazy loaders `require()` an ES module, which only works where `require(esm)`
// does (Node 20.19+, 22.12+, Bun): that is the condition `package.json` picks
// them under. The built CLI's own load trace is pinned in `scripts/lint-startup.test.ts`.
describe('lazy', () => {
  it('loads a working validator synchronously', () => {
    const validator = loadValidatorsSync().validate({ type: 'string' })
    expect(validator('ok')).toBe(true)
    expect(validator(1)).toMatchObject({ valid: false })
  })

  it('loads a working YAML parser synchronously', () => {
    expect(loadYamlSync().parseDocument('a: [1, 2]\n').toJS()).toEqual({ a: [1, 2] })
  })

  it('hands back the same module on every call', () => {
    expect(loadValidatorsSync()).toBe(loadValidatorsSync())
    expect(loadYamlSync()).toBe(loadYamlSync())
  })
})
