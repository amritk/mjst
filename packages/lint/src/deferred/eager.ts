import * as validators from '@amritk/runtime-validators'
import * as yaml from '@amritk/yaml'

/**
 * The synchronous loaders for runtimes that cannot `require()` an ES module:
 * Node 20.0–20.18 and 22.0–22.11, and anything else that matches neither the
 * `module-sync` nor the `bun` condition. Nothing can load late and
 * synchronously there, so these are static imports, exactly as before the
 * loads were deferred. `schema()`, `parseWithPointers` and the other
 * synchronous entry points keep working on those runtimes; they just do not
 * get the faster startup.
 *
 * Picked over `./lazy` by the `#lint-deferred` entry of `package.json` `imports`.
 */
export const loadValidatorsSync = (): typeof validators => validators

/** See {@link loadValidatorsSync}. */
export const loadYamlSync = (): typeof yaml => yaml
