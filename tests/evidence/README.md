# Evidence records for the tests

`repo/` is laid out like a checkout of konradevjob/clinic-chimp-evidence, so `npm test` can render documents that build their `evidence` and `references` blocks from records (`{"from": "<recommendation id>"}`) without the private repository.

- The `hallux-rigidus-*` recommendations and the findings and sources behind them are copied unchanged from the evidence repository at commit 31710f0 (2026-12-06). Refresh them from a checkout when those records change.
- Everything named `test-*` is made up for the must-fail tests: a recommendation resting on a retracted source, and a superseded recommendation. None of it is evidence.
