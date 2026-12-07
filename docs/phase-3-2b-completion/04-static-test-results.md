# Phase 3.2B Static Test Results

All static and runtime checks below were executed against [`supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql`](../../supabase/migrations/20261202180500_phase_3_2b_functions_triggers_indexes.sql) and [`supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql`](../../supabase/migrations/20261202175000_phase_3_2a_database_foundation.sql) after the `F-08` cascade-delete fix on an isolated disposable PostgreSQL 18.4 cluster (`hh_verify`, port `54399`), which was stopped and removed after testing. Live PostgreSQL verification completed all `38/38` scenarios in [`05-runtime-test-plan.md`](./05-runtime-test-plan.md), `10/10` F-08 regression tests, and `5/5` genuinely multi-session concurrency suites (`0` deadlocks).

---

## 1. Environment Check

| Tool | Status in Workspace Environment | Used for Live DB Execution? |
| :--- | :--- | :--- |
| PostgreSQL CLI (`psql.exe`) & Server (`postgres.exe` 18.4) | Installed (`C:\Program Files\PostgreSQL\18\bin\psql.exe`) | **Yes (Disposable Cluster `54399`)** — full `38/38` suite, `10/10` F-08 checks, `5/5` multi-session concurrency suites on `hh_verify` (stopped & deleted afterward) |
| Supabase CLI (`supabase`) | Not installed | No |
| Docker Desktop (`docker.exe`) | Installed | **No** — no container database started |
| Python AST parser (`pglast`) | Not installed (`pglast: False`) | No |
| PowerShell Static SQL Verifier | Executed across full 3.2A and 3.2B SQL | **Yes (Static Only)** |

---

## 2. Static Verification Results

| Check # | Verification Criterion | Result | Observed Output |
| :---: | :--- | :---: | :--- |
| 1 | Total SQL line count (`3.2B`) | **Passed** | `2413` lines |
| 2 | Defined functions (`CREATE OR REPLACE FUNCTION`) | **Passed** | `28` (`Parsed function bodies: 28`, balanced `56` `$$` delimiters) |
| 3 | Defined triggers (`CREATE TRIGGER`) | **Passed** | `33` (`Invalid trigger targets/functions: 0`, `Duplicate trigger names: 0`) |
| 4 | Indexes defined in `3.2B` (`CREATE INDEX` + `CREATE UNIQUE INDEX`) | **Passed** | `27` total (`26` secondary performance + `1` partial unique `uq_verification_one_pending_per_property`; invalid: `0`, duplicates: `0`, zero redundant overlap with `3.2A`) |
| 5 | Safe search path on every function (`SET search_path = ''`) | **Passed** | `28` / `28` non-comment definitions (`22` `SECURITY DEFINER`, `6` `SECURITY INVOKER`) |
| 6 | Public execution revocation (`REVOKE ALL ON FUNCTION ... FROM PUBLIC;`) | **Passed** | `28` / `28` (`100%`), plus exact `4` `GRANT EXECUTE` statements |
| 7 | No `CURRENT_USER` inside `SECURITY DEFINER` bodies | **Passed** | `0` occurrences (`SECURITY DEFINER w/ CURRENT_USER: 0`) |
| 8 | Invalid `pg_catalog.(coalesce\|nullif\|current_user)` calls | **Passed** | `0` occurrences |
| 9 | Out-of-scope DDL (`CREATE POLICY`, `ENABLE ROW LEVEL SECURITY`, `storage.buckets`, `CREATE TABLE`, `ALTER TABLE`, `CREATE VIEW`) | **Passed** | `0` occurrences outside comments |
| 10 | Duplicate local variable names inside `DECLARE` blocks | **Passed** | `0` functions with duplicate declarations |
| 11 | Schema & column cross-check against `16` Phase 3.2A tables | **Passed** | `16` tables parsed; `0` invalid `NEW.*` / `OLD.*` column references |
| 12 | Unqualified SQL table/function references inside function bodies | **Passed** | `0` unqualified SQL table/function identifiers |
| 13 | Phase 3.2A / frontend integrity (`git status -s` & `git diff --name-only`) | **Passed** | Tracked diff empty; Phase 3.2A left untouched during Phase 3.2B completion pass |

