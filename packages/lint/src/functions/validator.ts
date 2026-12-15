import type { validate } from '@amritk/runtime-validators'
import { loadValidatorsSync } from '#lint-deferred'

import { alphabetical } from './alphabetical'
import { casing } from './casing'
import { defined } from './defined'
import { enumeration } from './enumeration'
import { falsy } from './falsy'
import { length } from './length'
import { or } from './or'
import { pattern } from './pattern'
import { truthy } from './truthy'
import { typedEnum } from './typed-enum'
import { undefinedFn } from './undefined'
import { unreferencedReusableObject } from './unreferenced-reusable-object'
import { xor } from './xor'

/** Builds a validator for a JSON Schema. `@amritk/runtime-validators`' `validate`. */
export type BuildValidator = typeof validate

/**
 * The loaded `validate`, once something has loaded it. Module-level so a lint
 * run's async preload and a direct `schema()` call share it.
 */
let loaded: BuildValidator | undefined

/**
 * Loads `@amritk/runtime-validators` ahead of a lint run that may need it.
 * `createLinter().run()` awaits this before any rule executes, which is the
 * one async point where the module can be loaded on every supported runtime,
 * so `schema()` finds it ready inside the run.
 */
export const preloadValidator = async (): Promise<void> => {
  loaded ??= (await import('@amritk/runtime-validators')).validate
}

/**
 * Returns `validate`, loading it synchronously when no run has preloaded it —
 * a direct `schema()` call from a caller's own code. How it loads depends on
 * the runtime; see `../deferred/lazy.ts` and `../deferred/eager.ts`.
 */
export const getBuildValidator = (): BuildValidator => {
  loaded ??= loadValidatorsSync().validate
  return loaded
}

/** The built-in functions that never call `schema()`. Every built-in but `schema` itself. */
const VALIDATOR_FREE: ReadonlySet<unknown> = new Set([
  alphabetical,
  casing,
  defined,
  enumeration,
  falsy,
  length,
  or,
  pattern,
  truthy,
  typedEnum,
  undefinedFn,
  unreferencedReusableObject,
  xor,
])

/**
 * Whether a rule function might validate against a JSON Schema. Only the
 * built-ins are known not to: `schema` does, and a custom function may call
 * `schema()` itself (the OpenAPI and AsyncAPI presets' functions do), so a run
 * preloads the validator for anything it cannot vouch for.
 */
export const mayUseValidator = (fn: unknown): boolean => !VALIDATOR_FREE.has(fn)
