/**
 * The coercion for a required value whose schema leaves nothing to check: keep
 * whatever the input holds and use the default only when the key is missing.
 *
 * This is deliberately not `accessor ?? default`. `??` also replaces `null`, and
 * `null` is a perfectly valid value for a schema like `{}`, so a parser turned
 * `{ x: null }` into `{ x: <default> }`. A missing key reads as `undefined`, so
 * comparing against that fills only what the input never carried.
 */
export const fillWhenAbsent = (accessor: string, defaultValue: string): string =>
  // A default of `undefined` would only swap `undefined` for itself.
  defaultValue === 'undefined' ? accessor : `${accessor} === undefined ? ${defaultValue} : ${accessor}`
