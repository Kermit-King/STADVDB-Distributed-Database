# `REPEATABLE READ` Validation Report

**Date:** 2026-12-04  
**Scope:** Targeted regression validation after switching the deployed cluster's default isolation level to `REPEATABLE READ` (covering C1, C2, C3 same-field/different-field, R1–R4, and representative R5/R6), without modifying production algorithms or repeating throughput / isolation anomaly matrices.

---

## 1. Executive Summary

- **Live HTTP Coordinators (`REPEATABLE READ` Verified):** All three deployed coordinators (`:10214`, `:10215`, `:10216`) are healthy (`"status": "ok"`) and report `"isolationLevel": "REPEATABLE READ"` with all three MySQL nodes online (`latencyMs: 0–1`).
- **Distributed Concurrency Suite (`distributed-concurrency.test.ts`, 1 repetition):** **8 / 8 Vitest assertions passed** (`15.32s`) across Nodes 1–2 and 1–3:
  - **`C1` (1–2 & 1–3):** **`Pass`** (independent coordinators 1, 2, 3; direct reads returned identical copies).
  - **`C2`, `C3-same`, `C3-different` (1–2 & 1–3):** All HTTP, coordinator, replica-equality, and zero-pending-recovery assertions **passed**, **but** the JSONL evidence verdict is **`Inconclusive`** because `performance_schema.data_lock_waits` reported `"required fixture lock waits not observed"` (`lockWait.observed = false`), so effective InnoDB wait-transaction isolation could not be independently sampled from `performance_schema`.
- **Fixture Cleanup Audit (`audit-cleanup.ts`):** **`Pass`** — 8 fixtures checked, `0` remaining owned rows on Nodes 1, 2, and 3 (`2026-12-04T14-27-04.020Z-41b15b0e.jsonl`).
- **Automated `recovery-concurrency.test.ts` (`R5/R6`):** **Blocked** from automated execution (`Permission denied (publickey,password)` on `BatchMode=yes` SSH to `20214–20216`).

No production algorithms were modified, and all prior `READ COMMITTED` experimental evidence in `logs/experimental/evidence-index.md` remains preserved.

---

## 2. Live Cluster Health Check (`REPEATABLE READ`)

| Coordinator | Endpoint | Status | Reported `isolationLevel` | Node 1 / 2 / 3 DB Health |
|---|---|---|---|---|
| Node 1 | `http://ccscloud2.dlsu.edu.ph:10214/health` | `ok` | `REPEATABLE READ` | `true` (1 ms) / `true` (1 ms) / `true` (0 ms) |
| Node 2 | `http://ccscloud2.dlsu.edu.ph:10215/health` | `ok` | `REPEATABLE READ` | `true` (1 ms) / `true` (1 ms) / `true` (0 ms) |
| Node 3 | `http://ccscloud2.dlsu.edu.ph:10216/health` | `ok` | `REPEATABLE READ` | `true` (1 ms) / `true` (0 ms) / `true` (1 ms) |

---

## 3. Targeted Regression Run Results (`REPEATABLE READ`)

| Case | Pair | Vitest | JSONL Verdict | Retries | Lock-Wait Observation | Evidence Line |
|---|---|---|---|---|---|---|
| `C1` | 1–2 | Pass | **Pass** | 0 | N/A (read/read) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:8` |
| `C2` | 1–2 | Pass | **Inconclusive** | 0 | `observed: false` (`data_lock_waits` empty) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:11` |
| `C3-same` | 1–2 | Pass | **Inconclusive** | 0 | `observed: false` (`data_lock_waits` empty) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:14` |
| `C3-different` | 1–2 | Pass | **Inconclusive** | 0 | `observed: false` (`data_lock_waits` empty) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:17` |
| `C1` | 1–3 | Pass | **Pass** | 0 | N/A (read/read) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:20` |
| `C2` | 1–3 | Pass | **Inconclusive** | 0 | `observed: false` (`data_lock_waits` empty) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:23` |
| `C3-same` | 1–3 | Pass | **Inconclusive** | 0 | `observed: false` (`data_lock_waits` empty) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:26` |
| `C3-different` | 1–3 | Pass | **Inconclusive** | 0 | `observed: false` (`data_lock_waits` empty) | `2026-12-04T14-16-00.441Z-797a6933.jsonl:29` |
| `audit-cleanup` | 1, 2, 3 | Pass | **Pass** | — | 8 fixtures checked, 0 remaining rows | `2026-12-04T14-27-04.020Z-41b15b0e.jsonl:1` |
| `R1–R4`, `R5/R6` | — | — | **Not run via Vitest** | — | Blocked on `BatchMode` SSH; run R1–R4 via Test Lab UI | — |

---

## 4. Historical `READ COMMITTED` Evidence (Preserved)

All prior `READ COMMITTED` experimental records remain intact in `logs/experimental/evidence-index.md` (including `2026-12-04T08-42-18.115Z-32dec3c2.jsonl` and `2026-12-04T08-06-29.190Z-622874f6.jsonl`).
