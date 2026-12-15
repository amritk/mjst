import { describe, expect, it } from 'vitest'

import { generateValidationExpression } from './generate-validation-expression'

describe('generate-validation-expression', () => {
  it('fills a required non-schema-object value only when it is absent', () => {
    const result = generateValidationExpression('name', true, '""', true)
    expect(result).toBe('input?.["name"] === undefined ? "" : input?.["name"]')
  })

  it('returns accessor without default for non-schema objects when optional', () => {
    const result = generateValidationExpression('name', true, '""', false)
    expect(result).toBe('input?.["name"]')
  })

  it('generates string type validation', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', true)

    expect(result).toContain('typeof input?.["name"] === "string"')
    expect(result).toContain('String(input?.["name"])')
  })

  it('generates string validation with pattern', () => {
    const schema = { type: 'string' as const, pattern: '^[A-Z]' }
    const result = generateValidationExpression('code', schema, '""', true)

    expect(result).toContain('typeof input?.["code"] === "string"')
    expect(result).toContain('/^[A-Z]/u.test(input?.["code"])')
  })

  it('generates string validation with minLength', () => {
    const schema = { type: 'string' as const, minLength: 5 }
    const result = generateValidationExpression('name', schema, '""', true)

    expect(result).toContain('typeof input?.["name"] === "string"')
    expect(result).toContain('input?.["name"].length >= 5')
  })

  it('generates string validation with maxLength', () => {
    const schema = { type: 'string' as const, maxLength: 100 }
    const result = generateValidationExpression('name', schema, '""', true)

    expect(result).toContain('typeof input?.["name"] === "string"')
    expect(result).toContain('input?.["name"].length <= 100')
  })

  it('generates string validation with minLength and maxLength', () => {
    const schema = { type: 'string' as const, minLength: 5, maxLength: 100 }
    const result = generateValidationExpression('name', schema, '""', true)

    expect(result).toContain('input?.["name"].length >= 5')
    expect(result).toContain('input?.["name"].length <= 100')
  })

  it('generates number type validation', () => {
    const schema = { type: 'number' as const }
    const result = generateValidationExpression('age', schema, '0', true)

    expect(result).toContain('typeof input?.["age"] === "number"')
    expect(result).toContain('Number(input?.["age"])')
  })

  it('generates number validation with minimum', () => {
    const schema = { type: 'number' as const, minimum: 0 }
    const result = generateValidationExpression('age', schema, '0', true)

    expect(result).toContain('typeof input?.["age"] === "number"')
    expect(result).toContain('input?.["age"] >= 0')
  })

  it('generates number validation with maximum', () => {
    const schema = { type: 'number' as const, maximum: 100 }
    const result = generateValidationExpression('score', schema, '0', true)

    expect(result).toContain('typeof input?.["score"] === "number"')
    expect(result).toContain('input?.["score"] <= 100')
  })

  it('generates number validation with exclusiveMinimum', () => {
    const schema = { type: 'number' as const, exclusiveMinimum: 0 }
    const result = generateValidationExpression('price', schema, '0', true)

    expect(result).toContain('typeof input?.["price"] === "number"')
    expect(result).toContain('input?.["price"] > 0')
  })

  it('generates number validation with exclusiveMaximum', () => {
    const schema = { type: 'number' as const, exclusiveMaximum: 100 }
    const result = generateValidationExpression('percentage', schema, '0', true)

    expect(result).toContain('typeof input?.["percentage"] === "number"')
    expect(result).toContain('input?.["percentage"] < 100')
  })

  it('generates number validation with multipleOf', () => {
    const schema = { type: 'number' as const, multipleOf: 5 }
    const result = generateValidationExpression('quantity', schema, '0', true)

    expect(result).toContain('typeof input?.["quantity"] === "number"')
    // multipleOf uses the interpreter's epsilon-relative division check, not `% === 0`.
    expect(result).toContain('(Number.isInteger(input?.["quantity"]) && input?.["quantity"] % 5 === 0)')
  })

  it('generates integer type validation', () => {
    const schema = { type: 'integer' as const }
    const result = generateValidationExpression('count', schema, '0', true)

    expect(result).toContain('typeof input?.["count"] === "number"')
    expect(result).toContain('Number(input?.["count"])')
  })

  it('generates boolean type validation', () => {
    const schema = { type: 'boolean' as const }
    const result = generateValidationExpression('isActive', schema, 'false', true)

    expect(result).toContain('typeof input?.["isActive"] === "boolean"')
    // Not `Boolean(x)`: every non-empty string is truthy, so it read `"false"`
    // as `true`. The coercion is a token table, applied to the trimmed and
    // lowercased value.
    expect(result).not.toContain('Boolean(')
    expect(result).toContain('typeof input?.["isActive"] === "string" ? input?.["isActive"].trim().toLowerCase()')
  })

  describe('boolean coercion', () => {
    // The generated expression is the deliverable, so these run it rather than
    // matching its text: what matters is the verdict a parser reaches for a
    // value, not the shape of the chain that reaches it.
    const coerce = (value: unknown, defaultValue = 'false'): unknown => {
      const expression = generateValidationExpression('debug', { type: 'boolean' as const }, defaultValue, true)
      return new Function('input', `return (${expression})`)({ debug: value })
    }

    it('passes an actual boolean through untouched', () => {
      expect(coerce(true)).toBe(true)
      expect(coerce(false)).toBe(false)
    })

    it.each(['true', 'yes', 'y', 'on', '1'])('reads the string %j as true', (token) => {
      expect(coerce(token)).toBe(true)
    })

    // The headline bug: `Boolean("false")` is `true`, so an env-var-style config
    // that said *off* in every conventional spelling was parsed as *on*.
    it.each(['false', 'no', 'n', 'off', '0', ''])('reads the string %j as false', (token) => {
      expect(coerce(token)).toBe(false)
    })

    it('ignores case and surrounding whitespace', () => {
      expect(coerce('FALSE')).toBe(false)
      expect(coerce('  No  ')).toBe(false)
      expect(coerce('True')).toBe(true)
      expect(coerce('\tON\n')).toBe(true)
    })

    it('reads the numbers 1 and 0 as true and false', () => {
      expect(coerce(1)).toBe(true)
      expect(coerce(0)).toBe(false)
    })

    // Nothing here denotes a boolean, so the schema's default stands rather than
    // a guess — `Boolean` called every one of these `true`.
    it.each([2, -1, 'maybe', 'truthy', null, {}, []])('falls back to the default for %j', (value) => {
      expect(coerce(value)).toBe(false)
      expect(coerce(value, 'true')).toBe(true)
    })
  })

  it('generates array type validation', () => {
    const schema = { type: 'array' as const }
    const result = generateValidationExpression('tags', schema, '[]', true)

    expect(result).toContain('Array.isArray(input?.["tags"]) ? input?.["tags"] :')
    expect(result).not.toContain('Array.isArray(input?.["tags"]) ? input?.["tags"] : Array.isArray')
  })

  it('generates array validation with minItems', () => {
    const schema = { type: 'array' as const, minItems: 1 }
    const result = generateValidationExpression('tags', schema, '[]', true)

    expect(result).toContain('Array.isArray(input?.["tags"])')
    expect(result).toContain('input?.["tags"].length >= 1')
  })

  it('generates array validation with maxItems', () => {
    const schema = { type: 'array' as const, maxItems: 10 }
    const result = generateValidationExpression('tags', schema, '[]', true)

    expect(result).toContain('Array.isArray(input?.["tags"])')
    expect(result).toContain('input?.["tags"].length <= 10')
  })

  it('generates array validation with uniqueItems', () => {
    // Items of unknown type may be objects, and reference equality calls
    // `[{a:1},{a:1}]` unique — so this path has to use the same structural
    // comparison every other emitter uses, not a bare `new Set`.
    const schema = { type: 'array' as const, uniqueItems: true }
    const result = generateValidationExpression('tags', schema, '[]', true)

    expect(result).toContain('Array.isArray(input?.["tags"])')
    expect(result).toContain('JSON.stringify(_u')
    expect(result).toContain(').size === input?.["tags"].length')
  })

  it('generates object type validation', () => {
    const schema = { type: 'object' as const }
    const result = generateValidationExpression('user', schema, '{}', true)

    expect(result).toContain('isObject(input?.["user"])')
  })

  it('generates object validation with required properties', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        id: { type: 'number' as const },
        name: { type: 'string' as const },
      },
      required: ['id', 'name'],
    }
    const result = generateValidationExpression('user', schema, '{}', true)

    expect(result).toContain('"id" in input?.["user"]')
    expect(result).toContain('"name" in input?.["user"]')
  })

  it('generates object validation with minProperties', () => {
    const schema = { type: 'object' as const, minProperties: 2 }
    const result = generateValidationExpression('data', schema, '{}', true)

    expect(result).toContain('Object.keys(input?.["data"]).length >= 2')
  })

  it('generates object validation with maxProperties', () => {
    const schema = { type: 'object' as const, maxProperties: 5 }
    const result = generateValidationExpression('data', schema, '{}', true)

    expect(result).toContain('Object.keys(input?.["data"]).length <= 5')
  })

  it('generates object validation with additionalProperties false', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        id: { type: 'number' as const },
        name: { type: 'string' as const },
      },
      additionalProperties: false,
    }
    const result = generateValidationExpression('user', schema, '{}', true)

    expect(result).toContain('Object.keys(input?.["user"]).every(k => ["id","name"].includes(k))')
  })

  it('generates enum validation', () => {
    const schema = { enum: ['red', 'green', 'blue'] }
    const result = generateValidationExpression('color', schema, '"red"', true)

    expect(result).toContain(
      '(input?.["color"] === "red" || input?.["color"] === "green" || input?.["color"] === "blue")',
    )
  })

  it('generates enum validation with type', () => {
    const schema = { type: 'string' as const, enum: ['active', 'inactive'] }
    const result = generateValidationExpression('status', schema, '"active"', true)

    expect(result).toContain('typeof input?.["status"] === "string"')
    expect(result).toContain('(input?.["status"] === "active" || input?.["status"] === "inactive")')
  })

  it('handles $ref resolution', () => {
    const rootSchema = {
      $defs: {
        Address: {
          type: 'object' as const,
          properties: {
            street: { type: 'string' as const },
            city: { type: 'string' as const },
          },
        },
      },
    }
    const schema = { $ref: '#/$defs/Address' }
    const result = generateValidationExpression('address', schema, '{}', true, rootSchema)

    expect(result).toContain('typeof input?.["address"] === "object"')
    expect(result).toContain('input?.["address"] !== null')
  })

  it('handles circular $ref by breaking cycle', () => {
    const rootSchema = {
      $defs: {
        Node: {
          type: 'object' as const,
          properties: {
            value: { type: 'string' as const },
            next: { $ref: '#/$defs/Node' },
          },
        },
      },
    }
    const schema = { $ref: '#/$defs/Node' }
    const visitedRefs = new Set(['#/$defs/Node'])
    const result = generateValidationExpression('node', schema, '{}', true, rootSchema, visitedRefs)

    expect(result).toBe('input?.["node"] === undefined ? {} : input?.["node"]')
  })

  it('handles unresolvable $ref', () => {
    const rootSchema = {}
    const schema = { $ref: '#/$defs/NonExistent' }
    const result = generateValidationExpression('data', schema, '{}', true, rootSchema)

    expect(result).toBe('input?.["data"] === undefined ? {} : input?.["data"]')
  })

  it('generates oneOf validation without discriminator', () => {
    const schema = {
      oneOf: [{ type: 'string' as const }, { type: 'number' as const }],
    }
    const result = generateValidationExpression('value', schema, '""', true)

    expect(result).toContain('typeof input?.["value"] === "string"')
    expect(result).toContain('typeof input?.["value"] === "number"')
  })

  it('generates oneOf validation with discriminator', () => {
    const schema = {
      oneOf: [
        {
          type: 'object' as const,
          properties: {
            type: { const: 'circle' },
            radius: { type: 'number' as const },
          },
        },
        {
          type: 'object' as const,
          properties: {
            type: { const: 'square' },
            side: { type: 'number' as const },
          },
        },
      ],
    }
    const result = generateValidationExpression('shape', schema, '{}', true)

    expect(result).toContain('(input?.["shape"] as Record<string, unknown> | null | undefined)?.["type"]')
  })

  it('generates anyOf validation without discriminator', () => {
    const schema = {
      anyOf: [{ type: 'string' as const }, { type: 'number' as const }],
    }
    const result = generateValidationExpression('value', schema, '""', true)

    expect(result).toContain('typeof input?.["value"] === "string"')
    expect(result).toContain('typeof input?.["value"] === "number"')
  })

  it('generates anyOf validation with discriminator', () => {
    const schema = {
      anyOf: [
        {
          type: 'object' as const,
          properties: {
            kind: { const: 'A' },
            valueA: { type: 'string' as const },
          },
        },
        {
          type: 'object' as const,
          properties: {
            kind: { const: 'B' },
            valueB: { type: 'number' as const },
          },
        },
      ],
    }
    const result = generateValidationExpression('data', schema, '{}', true)

    expect(result).toContain('(input?.["data"] as Record<string, unknown> | null | undefined)?.["kind"]')
  })

  it('generates allOf validation', () => {
    const schema = {
      allOf: [{ type: 'object' as const }, { properties: { id: { type: 'number' as const } } }],
    }
    const result = generateValidationExpression('entity', schema, '{}', true)

    expect(result).toContain('typeof input?.["entity"] === "object"')
    expect(result).toContain('input?.["entity"] !== null')
  })

  it('generates not validation', () => {
    const schema = {
      not: { type: 'string' as const },
    }
    const result = generateValidationExpression('value', schema, 'null', true)

    expect(result).toContain('!(typeof input?.["value"] === "string")')
  })

  it('handles schema without type or enum for required field', () => {
    const schema = { description: 'Any value' }
    const result = generateValidationExpression('data', schema, 'null', true)

    expect(result).toBe('input?.["data"] === undefined ? null : input?.["data"]')
  })

  it('passes an optional field through when the schema has no type or enum', () => {
    const schema = { description: 'Any value' }
    const result = generateValidationExpression('data', schema, 'null', false)

    // Not `?? null`: the schema constrains nothing, so an absent optional key
    // must stay absent rather than be conjured into the result (and an explicit
    // `null` must survive instead of being replaced by the default).
    expect(result).toBe('input?.["data"]')
  })

  it('returns default value for required field when validation fails', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', true)

    expect(result).toContain('? input?.["name"]')
    expect(result).toContain(': ""')
  })

  it('returns undefined for optional field when validation fails', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', false)

    expect(result).toContain('? input?.["name"]')
    expect(result).toContain(': undefined')
  })

  it('includes type coercion for required string field', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', true)

    expect(result).toContain('String(input?.["name"])')
  })

  it('includes type coercion for required number field', () => {
    const schema = { type: 'number' as const }
    const result = generateValidationExpression('age', schema, '0', true)

    expect(result).toContain('Number(input?.["age"])')
  })

  it('includes type coercion for required boolean field', () => {
    const schema = { type: 'boolean' as const }
    const result = generateValidationExpression('isActive', schema, 'false', true)

    expect(result).toContain('input?.["isActive"] !== undefined ? ((_b) =>')
  })

  it('includes type coercion for required array field', () => {
    const schema = { type: 'array' as const }
    const result = generateValidationExpression('tags', schema, '[]', true)

    expect(result).toContain('Array.isArray(input?.["tags"]) ? input?.["tags"] :')
    expect(result).not.toContain('Array.isArray(input?.["tags"]) ? input?.["tags"] : Array.isArray')
  })

  it('includes type coercion for required object field', () => {
    const schema = { type: 'object' as const }
    const result = generateValidationExpression('user', schema, '{}', true)

    expect(result).toContain('typeof input?.["user"] === "object" && input?.["user"] !== null ? input?.["user"] : {}')
  })

  it('includes type coercion for optional string field', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', false)

    expect(result).toContain('String(input?.["name"])')
  })

  it('includes type coercion for optional number field', () => {
    const schema = { type: 'number' as const }
    const result = generateValidationExpression('age', schema, '0', false)

    expect(result).toContain('Number(input?.["age"])')
  })

  // Number() of a non-numeric string produces NaN, which silently poisons arithmetic.
  // The coercion must guard against it and fall back to the schema default instead.
  it('generates NaN-safe coercion for required number field', () => {
    const schema = { type: 'number' as const }
    const result = generateValidationExpression('age', schema, '0', true)

    expect(result).toBe(
      'typeof input?.["age"] === "number" ? input?.["age"] : (input?.["age"] !== undefined ? (Number.isFinite(Number(input?.["age"])) ? Number(input?.["age"]) : 0) : 0)',
    )
  })

  it('generates NaN-safe coercion for required integer field', () => {
    const schema = { type: 'integer' as const }
    const result = generateValidationExpression('count', schema, '0', true)

    expect(result).toBe(
      'typeof input?.["count"] === "number" && Number.isInteger(input?.["count"]) ? input?.["count"] : (input?.["count"] !== undefined ? (Number.isInteger(Number(input?.["count"])) ? Number(input?.["count"]) : 0) : 0)',
    )
  })

  it('generates NaN-safe coercion for optional number field', () => {
    const schema = { type: 'number' as const }
    const result = generateValidationExpression('age', schema, '0', false)

    expect(result).toBe(
      'typeof input?.["age"] === "number" ? input?.["age"] : (input?.["age"] !== undefined ? (Number.isFinite(Number(input?.["age"])) ? Number(input?.["age"]) : 0) : undefined)',
    )
  })

  it('generates NaN-safe coercion for required number field when knownNotUndefined', () => {
    const schema = { type: 'number' as const }
    const result = generateValidationExpression('age', schema, '0', true, undefined, undefined, undefined, true)

    expect(result).toBe(
      'typeof input?.["age"] === "number" ? input?.["age"] : (Number.isFinite(Number(input?.["age"])) ? Number(input?.["age"]) : 0)',
    )
  })

  it('handles empty oneOf array', () => {
    const schema = { oneOf: [] }
    const result = generateValidationExpression('value', schema, 'null', true)

    expect(result).toBe('input?.["value"] === undefined ? null : input?.["value"]')
  })

  it('handles empty anyOf array', () => {
    const schema = { anyOf: [] }
    const result = generateValidationExpression('value', schema, 'null', true)

    expect(result).toBe('input?.["value"] === undefined ? null : input?.["value"]')
  })

  it('handles empty allOf array', () => {
    const schema = { allOf: [] }
    const result = generateValidationExpression('value', schema, 'null', true)

    expect(result).toBe('input?.["value"] === undefined ? null : input?.["value"]')
  })

  it('handles empty enum array', () => {
    const schema = { enum: [] }
    const result = generateValidationExpression('value', schema, 'null', true)

    expect(result).toBe('input?.["value"] === undefined ? null : input?.["value"]')
  })

  it('combines multiple string constraints', () => {
    const schema = {
      type: 'string' as const,
      pattern: '^[A-Z]',
      minLength: 3,
      maxLength: 10,
    }
    const result = generateValidationExpression('code', schema, '""', true)

    expect(result).toContain('typeof input?.["code"] === "string"')
    expect(result).toContain('/^[A-Z]/u.test(input?.["code"])')
    expect(result).toContain('input?.["code"].length >= 3')
    expect(result).toContain('input?.["code"].length <= 10')
  })

  it('combines multiple number constraints', () => {
    const schema = {
      type: 'number' as const,
      minimum: 0,
      maximum: 100,
      multipleOf: 5,
    }
    const result = generateValidationExpression('score', schema, '0', true)

    expect(result).toContain('typeof input?.["score"] === "number"')
    expect(result).toContain('input?.["score"] >= 0')
    expect(result).toContain('input?.["score"] <= 100')
    expect(result).toContain('(Number.isInteger(input?.["score"]) && input?.["score"] % 5 === 0)')
  })

  it('combines multiple array constraints', () => {
    const schema = {
      type: 'array' as const,
      minItems: 1,
      maxItems: 10,
      uniqueItems: true,
    }
    const result = generateValidationExpression('tags', schema, '[]', true)

    expect(result).toContain('Array.isArray(input?.["tags"])')
    expect(result).toContain('input?.["tags"].length >= 1')
    expect(result).toContain('input?.["tags"].length <= 10')
    expect(result).toContain(').size === input?.["tags"].length')
  })

  it('combines multiple object constraints', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        id: { type: 'number' as const },
        name: { type: 'string' as const },
      },
      required: ['id'],
      minProperties: 1,
      maxProperties: 5,
      additionalProperties: false,
    }
    const result = generateValidationExpression('user', schema, '{}', true)

    expect(result).toContain('typeof input?.["user"] === "object"')
    expect(result).toContain('"id" in input?.["user"]')
    expect(result).toContain('Object.keys(input?.["user"]).length >= 1')
    expect(result).toContain('Object.keys(input?.["user"]).length <= 5')
    expect(result).toContain('Object.keys(input?.["user"]).every(k => ["id","name"].includes(k))')
  })

  it('handles object without properties but with additionalProperties false', () => {
    const schema = {
      type: 'object' as const,
      additionalProperties: false,
    }
    const result = generateValidationExpression('data', schema, '{}', true)

    expect(result).toContain('typeof input?.["data"] === "object"')
    expect(result).not.toContain('every')
  })

  it('handles uniqueItems set to false', () => {
    const schema = {
      type: 'array' as const,
      uniqueItems: false,
    }
    const result = generateValidationExpression('tags', schema, '[]', true)

    expect(result).toContain('Array.isArray(input?.["tags"])')
    expect(result).not.toContain('new Set')
  })

  it('handles complex nested validation with allOf', () => {
    const schema = {
      allOf: [
        { type: 'object' as const },
        {
          properties: {
            id: { type: 'number' as const, minimum: 1 },
            name: { type: 'string' as const, minLength: 1 },
          },
        },
      ],
    }
    const result = generateValidationExpression('entity', schema, '{}', true)

    expect(result).toContain('typeof input?.["entity"] === "object"')
  })

  it('handles not with complex schema', () => {
    const schema = {
      not: {
        type: 'object' as const,
        properties: {
          banned: { const: true },
        },
      },
    }
    const result = generateValidationExpression('user', schema, '{}', true)

    expect(result).toContain('!(typeof input?.["user"] === "object"')
  })

  it('handles $ref without rootSchema', () => {
    const schema = { $ref: '#/$defs/Something' }
    const result = generateValidationExpression('data', schema, '{}', true)

    expect(result).toBe('input?.["data"] === undefined ? {} : input?.["data"]')
  })

  it('generates validation for integer with all numeric constraints', () => {
    const schema = {
      type: 'integer' as const,
      minimum: 10,
      maximum: 100,
      exclusiveMinimum: 5,
      exclusiveMaximum: 105,
      multipleOf: 10,
    }
    const result = generateValidationExpression('count', schema, '0', true)

    expect(result).toContain('typeof input?.["count"] === "number"')
    expect(result).toContain('Number.isInteger(input?.["count"])')
    expect(result).toContain('input?.["count"] >= 10')
    expect(result).toContain('input?.["count"] <= 100')
    expect(result).toContain('input?.["count"] > 5')
    expect(result).toContain('input?.["count"] < 105')
    expect(result).toContain('(Number.isInteger(input?.["count"]) && input?.["count"] % 10 === 0)')
  })

  it('handles empty required array', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        id: { type: 'number' as const },
      },
      required: [],
    }
    const result = generateValidationExpression('user', schema, '{}', true)

    expect(result).toContain('typeof input?.["user"] === "object"')
    expect(result).not.toContain('" in input?.["user"]')
  })

  it('uses bracket notation for hyphenated property keys', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('x-linkedin', schema, '""', true)

    expect(result).toContain('input?.["x-linkedin"]')
    expect(result).not.toContain('input?.["x"]-linkedin')
  })

  it('removes redundant undefined check when knownNotUndefined is true for required field', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', true, undefined, undefined, undefined, true)

    // Should not have nested undefined check
    expect(result).not.toContain('!== undefined ? String')
    // Should have direct coercion
    expect(result).toContain('String(input?.["name"])')
  })

  it('removes redundant undefined check when knownNotUndefined is true for optional field', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', false, undefined, undefined, undefined, true)

    // Should not have nested undefined check
    expect(result).not.toContain('!== undefined ? String')
    // Should have direct coercion
    expect(result).toContain('String(input?.["name"])')
  })

  it('keeps undefined check when knownNotUndefined is false for required field', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', true, undefined, undefined, undefined, false)

    // Should have nested undefined check
    expect(result).toContain('!== undefined ? String')
  })

  it('removes redundant check for number coercion when knownNotUndefined is true', () => {
    const schema = { type: 'number' as const }
    const result = generateValidationExpression('age', schema, '0', true, undefined, undefined, undefined, true)

    // Should not have nested undefined check
    expect(result).not.toContain('!== undefined ? Number')
    // Should have direct coercion
    expect(result).toContain('Number(input?.["age"])')
  })

  it('removes redundant check for boolean coercion when knownNotUndefined is true', () => {
    const schema = { type: 'boolean' as const }
    const result = generateValidationExpression(
      'isActive',
      schema,
      'false',
      true,
      undefined,
      undefined,
      undefined,
      true,
    )

    // Should not have nested undefined check
    expect(result).not.toContain('!== undefined ? ((_b) =>')
    // Should have direct coercion
    expect(result).toContain('? input?.["isActive"] : ((_b) =>')
  })

  it('removes redundant check for array coercion when knownNotUndefined is true', () => {
    const schema = { type: 'array' as const }
    const result = generateValidationExpression('tags', schema, '[]', true, undefined, undefined, undefined, true)

    // Should still have the array check but not nested undefined
    expect(result).toContain('Array.isArray(input?.["tags"]) ? input?.["tags"] : []')
  })

  it('removes redundant check for object coercion when knownNotUndefined is true', () => {
    const schema = { type: 'object' as const }
    const result = generateValidationExpression('user', schema, '{}', true, undefined, undefined, undefined, true)

    // Should have object check but not nested undefined
    expect(result).toContain('typeof input?.["user"] === "object" && input?.["user"] !== null ? input?.["user"] : {}')
  })

  it('uses accessor override when provided', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', true, undefined, undefined, '_name')

    // Should use the provided accessor instead of input?.name
    expect(result).toContain('typeof _name === "string"')
    expect(result).toContain('String(_name)')
    expect(result).not.toContain('input?.["name"]')
  })

  it('combines accessor override with knownNotUndefined optimization', () => {
    const schema = { type: 'string' as const }
    const result = generateValidationExpression('name', schema, '""', true, undefined, undefined, '_name', true)

    // Should use cached variable and skip redundant check
    expect(result).toContain('typeof _name === "string"')
    expect(result).toContain('String(_name)')
    expect(result).not.toContain('!== undefined ? String')
    expect(result).not.toContain('input?.["name"]')
  })

  it('combines multiple allOf sub-schema checks with &&', () => {
    // Each sub-schema independently produces a type check, so allChecks has 2 items
    // and the loop body that appends ' && check[i]' (line 128) is exercised.
    const schema = { allOf: [{ type: 'string' as const }, { type: 'number' as const }] }
    const result = generateValidationExpression('value', schema, 'null', true)

    expect(result).toContain('typeof input?.["value"] === "string"')
    expect(result).toContain('&&')
    expect(result).toContain('typeof input?.["value"] === "number"')
  })

  it('fills only an absent value when allOf sub-schemas produce no checks', () => {
    // Empty sub-schemas produce no checks so allChecks.length === 0 (line 132)
    const schema = { allOf: [{}, {}] }
    const result = generateValidationExpression('value', schema, '"default"', true)

    expect(result).toBe('input?.["value"] === undefined ? "default" : input?.["value"]')
  })

  it('combines multiple not-schema checks with && inside negation', () => {
    // A not schema with two checks causes the not-loop body (line 141) to run
    const schema = { not: { type: 'string' as const, minLength: 1 } }
    const result = generateValidationExpression('value', schema, 'null', true)

    expect(result).toContain('!(')
    expect(result).toContain('typeof input?.["value"] === "string"')
    expect(result).toContain('&&')
    expect(result).toContain('input?.["value"].length >= 1')
  })

  it('returns conditional undefined for optional enum-only field without type coercion', () => {
    // An enum schema with no type and no coercion hits the final optional branch (line 270)
    const schema = { enum: ['active', 'inactive'] }
    const result = generateValidationExpression('status', schema, 'undefined', false)

    expect(result).toContain('? input?.["status"] : undefined')
  })

  it('checks instanceof and coerces a required x-mjst Date field', () => {
    const schema = { 'x-mjst': { instanceOf: 'Date' } }
    const result = generateValidationExpression('createdAt', schema, '{}', true)

    expect(result).toContain('input?.["createdAt"] instanceof Date')
    expect(result).toContain('new Date(input?.["createdAt"] as string | number | Date)')
    // An `Invalid Date` falls back to the required default rather than passing
    // through as an `instanceof Date` object whose every operation is NaN.
    expect(result).toContain('Number.isNaN(_d.getTime()) ? {} : _d')
  })

  it('checks instanceof and coerces an optional x-mjst Date field', () => {
    const schema = { 'x-mjst': { instanceOf: 'Date' } }
    const result = generateValidationExpression('createdAt', schema, 'undefined', false)

    expect(result).toContain('input?.["createdAt"] instanceof Date')
    // A present-but-invalid value is coerced via `new Date(...)`, but an
    // `Invalid Date` (NaN time) falls back to `undefined` instead of poisoning
    // downstream code with an object whose every operation is NaN.
    expect(result).toContain(
      'input?.["createdAt"] !== undefined ? ((_d) => Number.isNaN(_d.getTime()) ? undefined : _d)(new Date(',
    )
  })

  // An instanceOf naming a class the generators do not support is ignored, not
  // emitted: `input?.value instanceof CustomThing` compiled to a TS2304 and
  // threw a ReferenceError at runtime, because nothing declares that class.
  it('ignores an unsupported instanceOf instead of referencing a class that does not exist', () => {
    const schema = { 'x-mjst': { instanceOf: 'CustomThing' } }
    const result = generateValidationExpression('value', schema, '{}', true)

    expect(result).toBe('input?.["value"] === undefined ? {} : input?.["value"]')
  })

  it('checks typeof bigint for a required x-mjst primitive field', () => {
    const schema = { 'x-mjst': { primitive: 'bigint' } }
    const result = generateValidationExpression('balance', schema, '0n', true)

    expect(result).toBe('typeof input?.["balance"] === "bigint" ? input?.["balance"] : 0n')
  })

  it('checks typeof bigint for an optional x-mjst primitive field', () => {
    const schema = { 'x-mjst': { primitive: 'bigint' } }
    const result = generateValidationExpression('balance', schema, '0n', false)

    expect(result).toBe('typeof input?.["balance"] === "bigint" ? input?.["balance"] : undefined')
  })

  describe('caseInsensitive enum normalization', () => {
    const schema = { type: 'string' as const, enum: ['Active', 'Inactive'] }

    it('keeps the exact === fast branch and only normalizes on the failure branch', () => {
      const result = generateValidationExpression(
        'status',
        schema,
        '"Active"',
        true,
        undefined,
        undefined,
        undefined,
        undefined,
        true,
      )
      // The valid branch is untouched: exactly-cased members short-circuit here.
      expect(result).toContain(
        '(input?.["status"] === "Active" || input?.["status"] === "Inactive") ? input?.["status"] :',
      )
      // The normalization is spliced into the else branch only.
      expect(result).toContain('(input?.["status"] as string).toLowerCase()')
      expect(result).toContain('new Map([["active","Active"],["inactive","Inactive"]])')
      // Non-member / non-string still lands on the plain default.
      expect(result).toContain('?? "Active")')
    })

    it('emits no toLowerCase when the flag is off (unchanged fast path)', () => {
      const result = generateValidationExpression('status', schema, '"Active"', true)
      expect(result).not.toContain('toLowerCase')
      expect(result).toBe(
        'typeof input?.["status"] === "string" && (input?.["status"] === "Active" || input?.["status"] === "Inactive") ? input?.["status"] : "Active"',
      )
    })

    it('normalizes an optional enum toward undefined when no member matches', () => {
      const result = generateValidationExpression(
        'status',
        { enum: ['Active', 'Inactive'] },
        'undefined',
        false,
        undefined,
        undefined,
        undefined,
        undefined,
        true,
      )
      expect(result).toContain('(input?.["status"] as string).toLowerCase()')
      expect(result).toContain('?? undefined) : undefined)')
    })
  })
})
