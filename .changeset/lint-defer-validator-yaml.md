---
"@amritk/lint": patch
"@amritk/mjst": patch
---

`mjst lint` and `@amritk/lint` start faster when they don't need the JSON Schema validator or the YAML parser. A lint run loads `@amritk/runtime-validators` only when its ruleset has a `schema` rule or a custom function, and it loads `@amritk/yaml` only when it parses YAML. A tiny JSON spec with a core-functions ruleset now loads neither. The public API is unchanged and nothing synchronous became async. On Node 20.0–20.18 and 22.0–22.11, which cannot `require()` an ES module, both modules are still imported up front, as before.
