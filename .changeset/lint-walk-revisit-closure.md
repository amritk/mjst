---
'@amritk/lint': patch
---

Restore the speed of rule-dense lint runs on Bun. Since 0.10.0, the shared JSONPath walk created its revisit check as a closure inside the walk itself, and Bun often ran the whole walk in a slower mode for the rest of the process. A three-rule pass over a large spec took about 60% longer, even when no revisits were skipped. The check is now built outside the walk. Findings and `query` / `queryMany` results are unchanged.
