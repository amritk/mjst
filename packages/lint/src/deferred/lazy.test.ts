import { describe, expect, it } from 'vitest'

import { loadValidatorsSync } from './lazy'

// The lazy loaders `require()` the real, built package, as an installed copy
// would: that only works where `require(esm)` does (Node 20.19+, 22.12+, Bun),
// the condition `package.json` picks them under. Unit tests run before the
// workspace is built, with only `@amritk/runtime-validators` prebuilt (the root
// `pretest`), so `loadYamlSync` is covered against the built packages instead,
// by `scripts/lint-startup.test.ts` under Node and Bun.
describe('lazy', () => {
  it('loads a working validator synchronously', () => {
    const validator = loadValidatorsSync().validate({ type: 'string' })
    expect(validator('ok')).toBe(true)
    expect(validator(1)).toMatchObject({ valid: false })
  })

  it('hands back the same module on every call', () => {
    expect(loadValidatorsSync()).toBe(loadValidatorsSync())
  })
})
