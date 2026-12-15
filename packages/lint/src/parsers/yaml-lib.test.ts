import * as yaml from '@amritk/yaml'
import { describe, expect, it } from 'vitest'

import * as lib from './yaml-lib'

// One test, in order: the stand-ins swap themselves out on the first call, and
// vitest runs each file in a fresh module graph, so this sees them before that.
describe('yaml-lib', () => {
  it('loads @amritk/yaml on first call, then binds its functions directly', () => {
    expect(lib.parseDocument).not.toBe(yaml.parseDocument)
    expect(lib.isMap).not.toBe(yaml.isMap)

    const doc = lib.parseDocument('a: [1]\n')
    expect(doc.toJS()).toEqual({ a: [1] })

    expect(lib.isAlias).toBe(yaml.isAlias)
    expect(lib.isMap).toBe(yaml.isMap)
    expect(lib.isPair).toBe(yaml.isPair)
    expect(lib.isScalar).toBe(yaml.isScalar)
    expect(lib.isSeq).toBe(yaml.isSeq)
    expect(lib.keyText).toBe(yaml.keyText)
    expect(lib.parseAllDocuments).toBe(yaml.parseAllDocuments)
    expect(lib.parseDocument).toBe(yaml.parseDocument)
    expect(lib.isMap(doc.contents)).toBe(true)
  })
})
