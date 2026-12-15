---
"@amritk/validation": patch
---

Coercing parsers no longer replace an explicit `null` on a required property whose schema checks nothing (a type-less schema, a union or `allOf` whose branches check nothing, an unresolvable or cyclic `$ref`). The generated code used `input.x ?? <default>`, which treated `null` as missing; it now fills the default only when the key is absent.
