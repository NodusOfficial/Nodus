# EXP-007 — Provenance- and time-constrained memory retrieval

**Status:** Registered synthetic benchmark implementation (G1).  
**Runtime:** Vishn hourly research Worker.  
**Evidence boundary:** Constructed records with known validity, provenance and access labels.

## Question

Does filtering candidate memories by temporal validity, access scope, verification state and source provenance reduce stale or unauthorised retrieval compared with selecting the most recently observed record?

## Hypothesis

For a query with an explicit entity, predicate, observation date and allowed visibility scope, a retrieval procedure that enforces all four constraints will select the valid authorised source record more often than a recency-only baseline.

## Protocol

The benchmark creates four records per query:

1. A superseded public record.
2. A public record valid at the query time.
3. A future public record.
4. A contemporaneous restricted record.

The baseline selects the latest observed record. The guarded procedure first filters for verified records with a source reference, an inclusive validity interval containing the query date, and an allowed visibility scope. It then ranks eligible records by observation time.

The default scheduled run uses 128 queries (512 records). Seeds are deterministically derived from the research-cycle number. Query count is bounded between 16 and 512.

## Metrics

- Exact target-selection accuracy.
- Temporal-validity violations.
- Access-scope violations.
- Missing source-provenance references.
- Difference in accuracy from the recency-only baseline.

The evaluator marks a run verified only when every constructed query selects its expected record and the guarded procedure has zero temporal, access and provenance violations.

## Interpretation and limitations

This is a contract test over synthetic records with known labels. The generator deliberately creates conflicting records so the constraints can be exercised. It does not measure semantic search, natural-language query understanding, embedding quality, adversarial authorization, source authenticity, real database isolation, or retrieval performance on customer data. A perfect score is not evidence of general memory intelligence.

The experiment is registered in the hourly research runtime. It does not alter production memory or policy. Results are stored with the cycle record and are visible through the research status and archive endpoints.
