# External Teacher Dataset Intake Contract

External teacher datasets used for offline candidate curation are **private operational records**.
They live outside Git (for example under `.vishn-data/` or `VISHN_DATA_DIR`, which are gitignored)
and are never committed to a public repository.

`scripts/teacher-pool.mjs` validates JSONL intake files before any human review workflow:

```
npm run teachers:validate -- /path/outside/repo/teacher-records.jsonl
```

Each record must provide non-empty `id`, `teacher`, `model`, `collectedAt` (ISO-8601),
`task`, `prompt`, `teacherAnswer`, `critique`, `proposedCorrection`, a non-empty `evidence`
array, `evaluation.criteria` with `status` in `unreviewed | passed | rejected`, and a `review`
object (`reviewer`, `decision` in `pending | accepted | rejected`, `testIds`).

A record may be marked `accepted` only when a named reviewer approves it, its evaluation
status is `passed`, and at least one linked regression test ID is supplied. Validation
passes only structural review checks: it never proves a model capability gain on its own.

## Scheduled workflow installation note

The continuous-evaluation GitHub Actions workflow definition is versioned at
`config/github-workflows/continuous-evaluation.yml`. Copy it to
`.github/workflows/continuous-evaluation.yml` with a token carrying GitHub's
`workflow` OAuth scope to activate scheduled execution. It is stored outside
`.github/workflows/` because the connected GitHub integration token lacks that
scope; activating it via CI or workflow code was deliberately not attempted.
