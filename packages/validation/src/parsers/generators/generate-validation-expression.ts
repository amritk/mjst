import { regexTest } from '@amritk/helpers/escape-regex-pattern'
import { getDefaultValue } from '@amritk/helpers/get-default-value'
import { getMjstInstanceOf, getMjstPrimitive } from '@amritk/helpers/mjst-extension'
import { multipleOfPassExpr } from '@amritk/helpers/multiple-of-check'
import { resolveRef } from '@amritk/helpers/resolve-ref'
import { hasOwnCheck, safeAccessor } from '@amritk/helpers/safe-accessor'
import {
  hasAdditionalProperties,
  hasAllOf,
  hasAnyOf,
  hasConst,
  hasEnum,
  hasExclusiveMaximum,
  hasExclusiveMinimum,
  hasItems,
  hasMaxItems,
  hasMaximum,
  hasMaxLength,
  hasMaxProperties,
  hasMinItems,
  hasMinimum,
  hasMinLength,
  hasMinProperties,
  hasMultipleOf,
  hasOneOf,
  hasPattern,
  hasProperties,
  hasRef,
  hasRequired,
  hasType,
  hasUniqueItems,
  isSchemaObject,
} from '@amritk/helpers/schema-guards'
import { maxLengthPassExpr, minLengthPassExpr } from '@amritk/helpers/string-length-check'
import type { JSONSchema } from 'json-schema-typed/draft-2020-12'
import { fillWhenAbsent } from '#parsers/helpers/fill-when-absent'
import { findDiscriminator } from '#parsers/helpers/find-discriminator'

import { generateDiscriminatedUnionValidation } from './generate-discriminated-union-validation'
import { generateEnumCaseInsensitiveCoercion, generateEnumCheck } from './generate-enum-check'
import { generateNonDiscriminatedUnionValidation } from './generate-non-discriminated-union-validation'
import { generateSchemaChecks } from './generate-schema-checks'
import { generateUniqueItemsCheck } from './generate-unique-items-check'

/**
 * Coercion expression for an `x-mjst` instanceOf value, when one is known.
 * `Date` can be reconstructed from the common JSON encodings (ISO string or
 * epoch number); other classes have no safe generic coercion, so we return null
 * and the caller falls back to the default.
 */
const getInstanceCoercion = (accessor: string, instanceOf: string, defaultValue: string): string | null => {
  // A bare `new Date(bad)` yields an `Invalid Date` — an object that is
  // `instanceof Date` yet whose every operation is `NaN`, silently poisoning
  // downstream code. Construct once, then fall back to the default when the
  // result is invalid. This sits on the coercion (failure) branch only, so the
  // hot path never pays for it.
  if (instanceOf === 'Date')
    return `((_d) => Number.isNaN(_d.getTime()) ? ${defaultValue} : _d)(new Date(${accessor} as string | number | Date))`
  return null
}

/**
 * A boolean type check for an array element whose schema is a single scalar type
 * (the cases the element coercion below can handle). `integer` is treated as
 * `number` because the generated TS element type is `number`. Returns `null` for
 * objects, arrays, unions, `$ref`s, and anything richer.
 */
export const scalarItemTypeCheck = (itemSchema: JSONSchema, accessor: string): string | null => {
  if (!isSchemaObject(itemSchema) || !hasType(itemSchema) || hasEnum(itemSchema)) return null
  switch (itemSchema.type) {
    case 'string':
      return `typeof ${accessor} === "string"`
    case 'number':
      return `typeof ${accessor} === "number"`
    case 'integer':
      // `integer` items reject non-integral numbers; a bare typeof accepts `1.5`.
      return `typeof ${accessor} === "number" && Number.isInteger(${accessor})`
    case 'boolean':
      return `typeof ${accessor} === "boolean"`
    case 'null':
      return `${accessor} === null`
    default:
      return null
  }
}

/**
 * Keywords that narrow a scalar item beyond its `type`.
 * {@link scalarItemTypeCheck} renders the `typeof` test and nothing else, so an
 * item schema carrying one of these has to go through the full subschema matcher
 * instead — otherwise `{ items: { type: 'string', minLength: 1 } }` accepts
 * `[""]` on the fast path *and* in the strict assertion, where the bound is the
 * whole point of the schema.
 */
const SCALAR_ITEM_CONSTRAINTS: readonly string[] = [
  'pattern',
  'minLength',
  'maxLength',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'const',
  '$ref',
  'not',
  'allOf',
  'anyOf',
  'oneOf',
  'if',
]

/**
 * {@link scalarItemTypeCheck}, but only for an item schema whose `type` is the
 * *whole* constraint — the one case where the bare `typeof` test is an exact
 * match rather than a weakening of it. Emit sites that need a check they can
 * trust in both directions (a true-sound fast-path guard, a strict assertion
 * that throws) take this one; the coercion path keeps the looser
 * {@link isCoercibleItemSchema}, which coerces each element through the full
 * per-element expression and so applies the constraints anyway.
 */
export const plainScalarItemCheck = (itemSchema: JSONSchema, accessor: string): string | null => {
  if (!isSchemaObject(itemSchema)) return null
  const record = itemSchema as Record<string, unknown>
  if (SCALAR_ITEM_CONSTRAINTS.some((keyword) => keyword in record)) return null
  return scalarItemTypeCheck(itemSchema, accessor)
}

/**
 * True when an array's `items` schema can be coerced element-by-element by the
 * mapping slow path: single scalar types (via {@link scalarItemTypeCheck}) and
 * enums (whose validation expression coerces a non-member to the first member).
 * Anything richer (objects, unions, `$ref`s) needs a real item parser instead.
 */
export const isCoercibleItemSchema = (itemSchema: JSONSchema): boolean => {
  if (scalarItemTypeCheck(itemSchema, '_it') !== null) return true
  if (!isSchemaObject(itemSchema)) return false
  // An array-form `type` whose members are all scalars is as coercible as a
  // single one — generateValidationExpression checks it as a disjunction and
  // falls back to the first listed type. `scalarItemTypeCheck` is false for it
  // (`hasType` wants a string), so `{ items: { type: ['string','null'] } }`
  // passed every element through untouched and the coerced array kept whatever
  // it was given.
  const itemTypes = (itemSchema as Record<string, unknown>)['type']
  if (Array.isArray(itemTypes) && itemTypes.length > 0) {
    return itemTypes.every(
      (type) => typeof type === 'string' && scalarItemTypeCheck({ type } as JSONSchema, '_it') !== null,
    )
  }
  // A `const` item is the narrowest leaf there is — one permitted value — and
  // generateValidationExpression already coerces a non-match to it. Leaving it
  // out meant `{ items: { const: null } }` passed every element through
  // untouched, so the coerced array was still invalid against its own schema.
  if (hasConst(itemSchema)) return true
  return hasEnum(itemSchema) && itemSchema.enum.length > 0
}

/**
 * The tuple positions a schema declares, else `null`. `prefixItems` (JSON
 * Schema 2020-12) positions each element against its own subschema; draft-07
 * spelled the same construct as an array-valued `items`, which every other item
 * path skips (they all read `items` as a single schema), so it is normalized
 * here rather than left unchecked.
 */
export const getPrefixItems = (schema: JSONSchema): readonly JSONSchema[] | null => {
  if (!isSchemaObject(schema)) return null
  const prefix = (schema as Record<string, unknown>)['prefixItems']
  if (Array.isArray(prefix)) return prefix as JSONSchema[]
  // Draft-07 spelled the same thing as an array-valued `items` (with
  // `additionalItems` for the tail). Without this the positions went entirely
  // unchecked — `items` is only read as a single schema everywhere else, so an
  // array landed on no code path at all.
  return Array.isArray(schema.items) ? (schema.items as JSONSchema[]) : null
}

/**
 * Wraps a per-element boolean check into the `.every(...)` call that proves it
 * for a whole array, skipping the positions `prefixItems` already owns.
 *
 * In 2020-12 `items` is only the *tail* schema: it applies from
 * `prefixItems.length` onward. Checking every element against it made
 * `{ prefixItems: [{type:'string'}], items: {type:'number'} }` reject
 * `["a", 1, 2]` — a value Ajv accepts, and one the `[string?, ...number[]]` type
 * this generator emits admits, so the strict parser threw on its own declared
 * type. The index guard is short-circuited rather than sliced so the check stays
 * allocation-free on the hot path.
 *
 * The draft-07 tuple spelling needs no guard: there `items` *is* the tuple and
 * the tail lives in `additionalItems`, which no item check reads.
 */
export const everyTailItem = (accessor: string, itemCheck: string, schema: JSONSchema): string => {
  const prefix = isSchemaObject(schema) ? (schema as Record<string, unknown>)['prefixItems'] : undefined
  const tailStart = Array.isArray(prefix) ? prefix.length : 0
  // `_it` carries an explicit type because the accessor is not always something
  // TypeScript can narrow: a property named after an `Object.prototype` member
  // reads through a conditional expression (see safeAccessor), whose element
  // type the compiler cannot infer — the callback parameter came out implicitly
  // `any` and the generated file failed to build under `noImplicitAny`.
  return tailStart === 0
    ? `${accessor}.every((_it: unknown) => ${itemCheck})`
    : `${accessor}.every((_it: unknown, _ix: number) => _ix < ${tailStart} || (${itemCheck}))`
}

/**
 * True when a sibling `items: false` (2020-12) or `additionalItems: false`
 * (draft) caps a tuple's length — any element past the declared prefix is
 * disallowed, so the coercer drops it and strict mode rejects it.
 */
export const prefixItemsCapsLength = (schema: JSONSchema): boolean => {
  if (!isSchemaObject(schema)) return false
  const s = schema as Record<string, unknown>
  return (
    (Object.hasOwn(s, 'items') ? s['items'] : undefined) === false ||
    (Object.hasOwn(s, 'additionalItems') ? s['additionalItems'] : undefined) === false
  )
}

/**
 * A boolean type check for a single JSON Schema primitive type name. Unlike
 * {@link scalarItemTypeCheck} this also covers `array`/`object` (as inline shape
 * checks, so no `isObject` import is assumed) and enforces `integer` with
 * `Number.isInteger` — a bare `typeof === "number"` accepts `1.5`. Used to build
 * the disjunction for an array-form `type` (e.g. `["string","null"]`).
 */
export const singleTypeCheck = (accessor: string, type: string): string | null => {
  switch (type) {
    case 'string':
      return `typeof ${accessor} === "string"`
    case 'number':
      return `typeof ${accessor} === "number"`
    case 'integer':
      return `typeof ${accessor} === "number" && Number.isInteger(${accessor})`
    case 'boolean':
      return `typeof ${accessor} === "boolean"`
    case 'null':
      return `${accessor} === null`
    case 'array':
      return `Array.isArray(${accessor})`
    case 'object':
      return `typeof ${accessor} === "object" && ${accessor} !== null && !Array.isArray(${accessor})`
    default:
      return null
  }
}

/**
 * Returns the list of type names when `schema.type` is an array (the JSON Schema
 * multi-type / nullable idiom, e.g. `["string","null"]`), or `null` for a single
 * or absent type. Multi-type is validated as a *disjunction* of per-type checks.
 */
const getTypeArray = (schema: JSONSchema): string[] | null => {
  if (!isSchemaObject(schema) || !('type' in schema) || !Array.isArray(schema.type)) return null
  return schema.type as string[]
}

/**
 * The checks a coerced string still has to clear: its `pattern` and its length
 * bounds. Empty when the schema constrains nothing beyond `type: 'string'`, so
 * the common case keeps the bare `String(x)` coercion.
 */
const stringBoundChecks = (valueExpr: string, schema: JSONSchema): string[] => {
  const checks: string[] = []
  if (hasPattern(schema)) checks.push(regexTest(schema.pattern, valueExpr))
  if (hasMinLength(schema)) checks.push(minLengthPassExpr(valueExpr, schema.minLength))
  if (hasMaxLength(schema)) checks.push(maxLengthPassExpr(valueExpr, schema.maxLength))
  return checks
}

/**
 * The bounds a coerced number still has to clear. Empty when the schema
 * constrains nothing beyond its `type`, so the common case keeps the bare
 * finite/integer test.
 */
const numberBoundChecks = (valueExpr: string, schema: JSONSchema): string[] => {
  const checks: string[] = []
  if (hasMinimum(schema)) checks.push(`${valueExpr} >= ${schema.minimum}`)
  if (hasMaximum(schema)) checks.push(`${valueExpr} <= ${schema.maximum}`)
  if (hasExclusiveMinimum(schema)) checks.push(`${valueExpr} > ${schema.exclusiveMinimum}`)
  if (hasExclusiveMaximum(schema)) checks.push(`${valueExpr} < ${schema.exclusiveMaximum}`)
  if (hasMultipleOf(schema)) checks.push(multipleOfPassExpr(valueExpr, schema.multipleOf))
  return checks
}

/**
 * The string spellings a boolean coercion accepts, matched against the input
 * lowercased and trimmed. Beyond `"true"` / `"false"` they are the tokens
 * environment variables and CLI flags are actually written with — `DEBUG=no`,
 * `FEATURE=on`, `VERBOSE=1` — which is the shape of input a coercing parser is
 * handed in the first place.
 *
 * `""` reads as false: an exported-but-empty variable is the conventional way to
 * say "off", and a repairing parser has to answer something for it.
 */
const BOOLEAN_TRUE_TOKENS: readonly string[] = ['true', 'yes', 'y', 'on', '1']
const BOOLEAN_FALSE_TOKENS: readonly string[] = ['false', 'no', 'n', 'off', '0', '']

/**
 * Coercion expression for `type: 'boolean'`.
 *
 * Emphatically *not* `Boolean(x)`: every non-empty string is truthy in
 * JavaScript, so that turned `"false"`, `"no"` and `"0"` — the three most common
 * ways a config file or environment variable says *off* — into `true`, silently
 * enabling whatever the flag guarded. It read `2` and `{}` as `true` just as
 * confidently.
 *
 * So the coercion is a table, not a truthiness test: the recognized spellings on
 * each side, plus the numbers `1` and `0` that JSON encodings of a flag use.
 * Anything else — `2`, `"maybe"`, an object, `null` — is not a boolean in
 * disguise, and inventing a verdict for it is what caused the bug above, so it
 * takes the schema's default like every other uncoercible value here does.
 */
const getBooleanCoercion = (accessor: string, defaultValue: string): string => {
  // The tokens are this file's own ASCII constants, so they need no escaping;
  // the trailing literals cover the non-string encodings of the same flag —
  // `1` / `0`, and the boolean itself, so the expression stands on its own
  // rather than relying on the caller having ruled one out.
  const side = (tokens: readonly string[], literals: readonly string[]): string =>
    [...tokens.map((token) => `"${token}"`), ...literals].map((term) => `_b === ${term}`).join(' || ')
  // Case and surrounding whitespace fold once, on the way in, so the table
  // itself stays a chain of strict equalities: `"FALSE"` and `" no "` reach it
  // already spelled the way it lists them.
  const normalized = `typeof ${accessor} === "string" ? ${accessor}.trim().toLowerCase() : ${accessor}`
  const truthy = side(BOOLEAN_TRUE_TOKENS, ['1', 'true'])
  const falsy = side(BOOLEAN_FALSE_TOKENS, ['0', 'false'])
  return `((_b) => ${truthy} ? true : ${falsy} ? false : ${defaultValue})(${normalized})`
}

/**
 * Generates a type coercion expression for converting a value to the expected type.
 */
const getTypeCoercion = (accessor: string, schema: JSONSchema, defaultValue: string): string | null => {
  if (!hasType(schema)) {
    return null
  }

  switch (schema.type) {
    case 'string': {
      const coerced = `String(${accessor})`
      // `String(x)` satisfies `type: 'string'` but nothing else: it produced
      // `""` for a missing value and `"[object Object]"` for an object, both of
      // which a `minLength` / `maxLength` / `pattern` schema rejects — so the
      // "repaired" value was still invalid. Bind it once and keep it only when
      // it actually clears the bounds, exactly as the numeric cases below do.
      const bounds = stringBoundChecks('_s', schema)
      if (bounds.length === 0) return coerced
      return `((_s) => ${bounds.join(' && ')} ? _s : ${defaultValue})(${coerced})`
    }
    case 'number':
    case 'integer': {
      // Number() of a non-numeric string produces NaN, which silently poisons
      // arithmetic; an `integer` additionally has to reject `1.5`, or the
      // "repaired" value still fails validation.
      const wellFormed = schema.type === 'integer' ? 'Number.isInteger' : 'Number.isFinite'
      const bounds = numberBoundChecks('_n', schema)
      // The bounds belong here for the same reason: `Number(-1)` cleared
      // `Number.isInteger` and was handed back as the repair for a
      // `{ minimum: 0 }` schema it does not satisfy. They need the conversion
      // bound to a name (it appears in every term), so an unbounded schema —
      // the common case — keeps the allocation-free inline form instead.
      const n = `Number(${accessor})`
      if (bounds.length === 0) return `(${wellFormed}(${n}) ? ${n} : ${defaultValue})`
      return `((_n) => ${[`${wellFormed}(_n)`, ...bounds].join(' && ')} ? _n : ${defaultValue})(${n})`
    }
    case 'boolean':
      return getBooleanCoercion(accessor, defaultValue)
    case 'array':
      // The schema's own fallback, not a bare `[]`: that ignored `minItems` (and
      // the `prefixItems` positions below it), so the coerced value was not an
      // instance of the schema that produced it. `getDefaultValue` builds one
      // that is.
      return defaultValue
    case 'object':
      // Fall back to the schema's default (which fills required properties)
      // rather than a bare `{}`, so a coerced object is a valid instance.
      return `typeof ${accessor} === "object" && ${accessor} !== null ? ${accessor} : ${defaultValue}`
    default:
      return null
  }
}

/**
 * Generates a validation expression that checks if a value matches the expected type.
 * Returns the value if valid, coerces to the correct type if invalid, or uses default if required and missing.
 * Supports type checking, pattern validation, enum validation, union types, and $ref resolution.
 */
export const generateValidationExpression = (
  key: string,
  schema: JSONSchema,
  defaultValue: string,
  isRequired: boolean,
  rootSchema?: Record<string, unknown>,
  visitedRefs?: Set<string>,
  accessorOverride?: string,
  knownNotUndefined?: boolean,
  caseInsensitive?: boolean,
): string => {
  const accessor = accessorOverride ?? safeAccessor('input?', key)
  const checks: string[] = []

  if (!isSchemaObject(schema)) {
    return isRequired ? fillWhenAbsent(accessor, defaultValue) : accessor
  }

  // Handle x-mjst instanceOf (e.g. Date): the value must be an instance of the
  // named class. Invalid values are coerced when a coercer is known, otherwise
  // they fall back to the default (required) or undefined (optional).
  const instanceOf = getMjstInstanceOf(schema)
  if (instanceOf) {
    const valid = `${accessor} instanceof ${instanceOf}`
    // The coercer's own invalid-value fallback matches the branch it sits on:
    // the default for a required property, `undefined` for an optional one.
    if (isRequired) {
      const coercion = getInstanceCoercion(accessor, instanceOf, defaultValue)
      return coercion
        ? `${valid} ? ${accessor} : (${accessor} !== undefined ? ${coercion} : ${defaultValue})`
        : `${valid} ? ${accessor} : ${defaultValue}`
    }
    const coercion = getInstanceCoercion(accessor, instanceOf, 'undefined')
    return coercion
      ? `${valid} ? ${accessor} : (${accessor} !== undefined ? ${coercion} : undefined)`
      : `${valid} ? ${accessor} : undefined`
  }

  // Handle x-mjst primitive (e.g. bigint): validate with typeof. We do not
  // coerce — BigInt() throws on invalid input, which a pure coercion expression
  // cannot guard — so invalid values fall back to the default (required) or
  // undefined (optional).
  const primitive = getMjstPrimitive(schema)
  if (primitive) {
    const valid = `typeof ${accessor} === "${primitive}"`
    return isRequired ? `${valid} ? ${accessor} : ${defaultValue}` : `${valid} ? ${accessor} : undefined`
  }

  // Handle $ref - resolve and validate against the referenced schema
  if (hasRef(schema) && rootSchema) {
    const ref = schema.$ref

    // If we have already visited this ref, we have a circular reference - return accessor to break cycle
    if (visitedRefs?.has(ref)) {
      return isRequired ? fillWhenAbsent(accessor, defaultValue) : accessor
    }

    const resolvedSchema = resolveRef(ref, rootSchema)
    if (resolvedSchema) {
      const visited = new Set(visitedRefs)
      visited.add(ref)

      return generateValidationExpression(
        key,
        resolvedSchema,
        defaultValue,
        isRequired,
        rootSchema,
        visited,
        undefined,
        undefined,
        caseInsensitive,
      )
    }
  }

  // Handle union types (oneOf, anyOf)
  if (hasOneOf(schema) && schema.oneOf.length > 0) {
    const discriminator = findDiscriminator(schema.oneOf)
    if (discriminator) {
      return generateDiscriminatedUnionValidation(accessor, schema.oneOf, discriminator, defaultValue, isRequired)
    }
    return generateNonDiscriminatedUnionValidation(accessor, schema.oneOf, defaultValue, isRequired)
  }

  if (hasAnyOf(schema) && schema.anyOf.length > 0) {
    const discriminator = findDiscriminator(schema.anyOf)
    if (discriminator) {
      return generateDiscriminatedUnionValidation(accessor, schema.anyOf, discriminator, defaultValue, isRequired)
    }
    return generateNonDiscriminatedUnionValidation(accessor, schema.anyOf, defaultValue, isRequired)
  }

  // Handle allOf (intersection - all schemas must match)
  if (hasAllOf(schema) && schema.allOf.length > 0) {
    const allChecks: string[] = []
    for (const subSchema of schema.allOf) {
      const subChecks = generateSchemaChecks(accessor, subSchema)
      allChecks.push(...subChecks)
    }

    if (allChecks.length > 0) {
      let combinedCheck = allChecks[0]
      for (let i = 1; i < allChecks.length; i++) {
        combinedCheck += ' && ' + allChecks[i]
      }
      // An *optional* property falls back to `undefined`, not to the schema's
      // default: this branch ran for an absent key too, so a coercing parser
      // invented `{ id: {} }` on input that never carried an `id` — and the
      // strict combined parser, which builds from these same expressions,
      // returned a value that did not equal the one it had just accepted.
      return `${combinedCheck} ? ${accessor} : ${isRequired ? defaultValue : 'undefined'}`
    }
    return isRequired ? fillWhenAbsent(accessor, defaultValue) : accessor
  }

  // Handle not (negation - value must NOT match this schema)
  if ('not' in schema && schema.not) {
    const notChecks = generateSchemaChecks(accessor, schema.not)
    if (notChecks.length > 0) {
      let combinedNotCheck = notChecks[0]
      for (let i = 1; i < notChecks.length; i++) {
        combinedNotCheck += ' && ' + notChecks[i]
      }
      // Same optional-property rule as the `allOf` branch above.
      return `!(${combinedNotCheck}) ? ${accessor} : ${isRequired ? defaultValue : 'undefined'}`
    }
  }

  // Handle const — single exact value that must match
  if (hasConst(schema)) {
    const constLiteral = JSON.stringify(schema.const)
    return isRequired
      ? `${accessor} === ${constLiteral} ? ${accessor} : ${constLiteral}`
      : `${accessor} === ${constLiteral} ? ${accessor} : (${accessor} !== undefined ? ${constLiteral} : undefined)`
  }

  // Array-form `type` (multi-type / nullable, e.g. `["string","null"]`). `hasType`
  // is false for an array `type`, so without this the value would fall through
  // every branch below and emit NO validation — not even a required-presence
  // check. Emit a disjunction: the value is accepted when it matches ANY listed
  // type, otherwise it is coerced to the default (required) or dropped (optional).
  // A missing value fails every disjunct, so `required` presence is still enforced.
  const typeArray = getTypeArray(schema)
  if (typeArray && !hasEnum(schema)) {
    const checks = typeArray.map((t) => singleTypeCheck(accessor, t)).filter((c): c is string => c !== null)
    if (checks.length > 0) {
      const combined = checks.map((c) => `(${c})`).join(' || ')
      return isRequired ? `${combined} ? ${accessor} : ${defaultValue}` : `${combined} ? ${accessor} : undefined`
    }
  }

  if (!hasType(schema) && !hasEnum(schema)) {
    // A type-less schema constrains nothing this expression can check, so the
    // value passes through untouched: an optional key stays absent, and a
    // required one takes the default only when the input never carried it.
    return isRequired ? fillWhenAbsent(accessor, defaultValue) : accessor
  }

  // Tuple `prefixItems`: coerce each declared position through its own subschema
  // and, with a sibling `items: false`/`additionalItems: false`, drop any element
  // past the tuple length. A shorter input keeps its absent trailing positions.
  // The fast path only takes a tuple whose present positions are already
  // well-typed, so a mistyped position reaches here.
  const prefixItems = getPrefixItems(schema)
  if (hasType(schema) && schema.type === 'array' && prefixItems) {
    const mapped = generatePrefixItemsMap(
      accessor,
      prefixItems,
      prefixItemsCapsLength(schema),
      rootSchema,
      visitedRefs,
      caseInsensitive,
    )
    const built = `(Array.isArray(${accessor}) ? ${mapped} : ${defaultValue})`
    return isRequired ? built : `(${accessor} !== undefined ? ${built} : undefined)`
  }

  // An array of scalar or enum items: coerce each element so e.g. `number[]`
  // actually contains numbers and an enum member set holds. The fast path only
  // takes a well-typed array, so a mistyped element reaches here. ($ref and
  // inline-object items use the caller's validateArray path; union items still
  // pass through.)
  if (
    hasType(schema) &&
    schema.type === 'array' &&
    hasItems(schema) &&
    !Array.isArray(schema.items) &&
    isCoercibleItemSchema(schema.items)
  ) {
    const itemSchema = schema.items
    const itemExpr = generateValidationExpression(
      '',
      itemSchema,
      getDefaultValue(itemSchema),
      true,
      rootSchema,
      visitedRefs,
      '_it',
      true,
      caseInsensitive,
    )
    const mapped = `(Array.isArray(${accessor}) ? (${accessor} as unknown[]).map((_it) => ${itemExpr}) : ${defaultValue})`
    return isRequired ? mapped : `(${accessor} !== undefined ? ${mapped} : undefined)`
  }

  // Build type-specific checks
  if (hasType(schema)) {
    switch (schema.type) {
      case 'string': {
        checks.push(`typeof ${accessor} === "string"`)
        if (hasPattern(schema)) {
          checks.push(regexTest(schema.pattern, accessor))
        }
        // Code points, not UTF-16 units — see string-length-check. A bare
        // `.length` disagreed with the strict assertions and the matcher, which
        // both count code points, so an astral string took a different branch
        // here than the check that decides whether it is valid at all.
        if (hasMinLength(schema)) {
          checks.push(minLengthPassExpr(accessor, schema.minLength))
        }
        if (hasMaxLength(schema)) {
          checks.push(maxLengthPassExpr(accessor, schema.maxLength))
        }
        break
      }
      case 'number':
      case 'integer': {
        checks.push(`typeof ${accessor} === "number"`)
        // `integer` must reject non-integral numbers; a bare `typeof === "number"`
        // accepts `1.5`. Matches the validators package (which uses Number.isInteger).
        if (schema.type === 'integer') {
          checks.push(`Number.isInteger(${accessor})`)
        }
        if (hasMinimum(schema)) {
          checks.push(`${accessor} >= ${schema.minimum}`)
        }
        if (hasMaximum(schema)) {
          checks.push(`${accessor} <= ${schema.maximum}`)
        }
        if (hasExclusiveMinimum(schema)) {
          checks.push(`${accessor} > ${schema.exclusiveMinimum}`)
        }
        if (hasExclusiveMaximum(schema)) {
          checks.push(`${accessor} < ${schema.exclusiveMaximum}`)
        }
        if (hasMultipleOf(schema)) {
          checks.push(multipleOfPassExpr(accessor, schema.multipleOf))
        }
        break
      }
      case 'boolean':
        checks.push(`typeof ${accessor} === "boolean"`)
        break
      case 'null':
        checks.push(`${accessor} === null`)
        break
      case 'array': {
        checks.push(`Array.isArray(${accessor})`)
        if (hasMinItems(schema)) {
          checks.push(`${accessor}.length >= ${schema.minItems}`)
        }
        if (hasMaxItems(schema)) {
          checks.push(`${accessor}.length <= ${schema.maxItems}`)
        }
        if (hasUniqueItems(schema) && schema.uniqueItems === true) {
          // The shared check, not a bare `new Set(...)`: reference equality
          // calls `[{a:1},{a:1}]` unique, so this path accepted duplicates that
          // every other emitter rejects. `generateUniqueItemsCheck` keeps the
          // cheap scalar form where the item type allows it.
          checks.push(generateUniqueItemsCheck(accessor, schema))
        }
        break
      }
      case 'object': {
        checks.push(`isObject(${accessor})`)
        // Check required properties exist
        if (hasRequired(schema) && schema.required.length > 0) {
          for (const requiredKey of schema.required) {
            checks.push(hasOwnCheck(accessor, requiredKey))
          }
        }
        // Check minProperties
        if (hasMinProperties(schema)) {
          checks.push(`Object.keys(${accessor}).length >= ${schema.minProperties}`)
        }
        // Check maxProperties
        if (hasMaxProperties(schema)) {
          checks.push(`Object.keys(${accessor}).length <= ${schema.maxProperties}`)
        }
        // Check additionalProperties
        if (hasAdditionalProperties(schema) && schema.additionalProperties === false && hasProperties(schema)) {
          const allowedKeys = Object.keys(schema.properties)
          const allowedKeysStr = JSON.stringify(allowedKeys)
          checks.push(`Object.keys(${accessor}).every(k => ${allowedKeysStr}.includes(k))`)
        }
        break
      }
    }
  }

  // Add enum check if present
  if (hasEnum(schema) && schema.enum.length > 0) {
    checks.push(generateEnumCheck(accessor, schema.enum))
  }

  // Combine all checks
  if (checks.length === 0) {
    return isRequired ? fillWhenAbsent(accessor, defaultValue) : accessor
  }

  let combinedCheck = checks[0]
  for (let i = 1; i < checks.length; i++) {
    combinedCheck += ' && ' + checks[i]
  }

  // Generate the fallback value
  // If the value exists but fails validation, try to coerce it
  // If the value is missing and required, use the default
  //
  // `enum` constrains the value to a fixed set, so type coercion (e.g.
  // `String(x)`) can't rescue a non-member — `String("z")` is still not in the
  // enum. Fall back to the default (the first enum value) so the result is always
  // a valid member of the declared literal-union type.
  const typeCoercion = hasEnum(schema) ? null : getTypeCoercion(accessor, schema, defaultValue)

  // Case-insensitive enum normalization is spliced into the *failure* branch of
  // the ternary only, so an already-valid (exactly-cased) member takes the
  // `${accessor}` fast branch untouched. A mis-cased string folds to the exact
  // member; anything else falls through to the branch's normal fallback. `null`
  // when the flag is off or no member is a string, so the plain fallback stands.
  const enumFallback = (fallback: string): string =>
    (caseInsensitive && hasEnum(schema) && schema.enum.length > 0
      ? generateEnumCaseInsensitiveCoercion(accessor, schema.enum, fallback)
      : null) ?? fallback

  if (isRequired) {
    // For required fields: valid ? use_value : (exists ? coerce : default)
    if (typeCoercion) {
      // If we know the value is not undefined (e.g., we're inside an undefined check),
      // we can skip the redundant undefined check
      if (knownNotUndefined) {
        return `${combinedCheck} ? ${accessor} : ${typeCoercion}`
      }
      return `${combinedCheck} ? ${accessor} : (${accessor} !== undefined ? ${typeCoercion} : ${defaultValue})`
    }
    return `${combinedCheck} ? ${accessor} : ${enumFallback(defaultValue)}`
  } else {
    // For optional fields: valid ? use_value : (exists ? coerce : undefined)
    if (typeCoercion) {
      // If we know the value is not undefined, we can skip the check and just coerce
      if (knownNotUndefined) {
        return `${combinedCheck} ? ${accessor} : ${typeCoercion}`
      }
      return `${combinedCheck} ? ${accessor} : (${accessor} !== undefined ? ${typeCoercion} : undefined)`
    }
    return `${combinedCheck} ? ${accessor} : ${enumFallback('undefined')}`
  }
}

/**
 * Builds the coercion transform for a tuple `prefixItems` array: an index-matched
 * `.map` where each declared position runs through its own subschema's coercion
 * (present positions only — a shorter input keeps its absent trailing positions),
 * and every element past the tuple passes through unchanged. When `capLength` is
 * set (a sibling `items: false`), a trailing `.slice(0, N)` drops those extras.
 * `accessor` must already be known to be an array (the caller guards with
 * `Array.isArray`). `$ref` positions resolve against `rootSchema` when provided.
 */
export const generatePrefixItemsMap = (
  accessor: string,
  prefix: readonly JSONSchema[],
  capLength: boolean,
  rootSchema?: Record<string, unknown>,
  visitedRefs?: Set<string>,
  caseInsensitive?: boolean,
): string => {
  const branches = prefix.map((rawPos, i) => {
    // Resolve a position `$ref` to its target here: generateValidationExpression's
    // own ref path rebuilds the accessor from the property key, which would
    // discard the `_el` element accessor an override needs — so hand it the
    // concrete schema directly instead.
    let pos = rawPos
    if (isSchemaObject(pos) && hasRef(pos) && rootSchema) {
      const resolved = resolveRef((pos as { $ref: string }).$ref, rootSchema)
      if (resolved) pos = resolved as JSONSchema
    }
    const posExpr = generateValidationExpression(
      '',
      pos,
      getDefaultValue(pos),
      true,
      rootSchema,
      visitedRefs,
      '_el',
      true,
      caseInsensitive,
    )
    return `_i === ${i} ? ${posExpr}`
  })
  const mapped = `(${accessor} as unknown[]).map((_el, _i) => ${[...branches, '_el'].join(' : ')})`
  return capLength ? `${mapped}.slice(0, ${prefix.length})` : mapped
}
