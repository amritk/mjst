import { createRequire } from 'node:module'
import type * as validators from '@amritk/runtime-validators'
import type * as yaml from '@amritk/yaml'

const require = createRequire(import.meta.url)

/**
 * The synchronous loaders for runtimes that can `require()` an ES module: Node
 * 20.19+ and 22.12+ (which match the `module-sync` condition) and Bun. Nothing
 * is loaded until something synchronous asks for it, so a run that lints a
 * JSON document without a `schema` rule loads neither
 * `@amritk/runtime-validators` nor `@amritk/yaml`. A `require()` of an ES
 * module shares the loader's module cache, so this and an `import()` of the
 * same package hand back one instance.
 *
 * Picked over `./eager` by the `#lint-deferred` entry of `package.json` `imports`.
 */
export const loadValidatorsSync = (): typeof validators => require('@amritk/runtime-validators') as typeof validators

/** See {@link loadValidatorsSync}. */
export const loadYamlSync = (): typeof yaml => require('@amritk/yaml') as typeof yaml
