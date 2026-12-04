# Experimental evidence index

Machine-generated factual inventory, not a technical report. Every case attempt is retained. Inconclusive setup attempts are not completed experiments. Unknown counters are not zero. Line references identify exact raw JSONL records; nearby fixture/preflight/cleanup records supply supporting evidence.

## Latest complete isolation matrix and C1 batch

Latest isolation file with at least 48 case attempts (selected by timestamp, not verdict): 2026-12-04T08-06-29.190Z-622874f6.jsonl.

| Isolation | I1 value during uncommitted update | I1 after rollback | I2 first → second | Blocking evidence | Pass / attempted |
| --- | --- | --- | --- | --- | --- |
| READ UNCOMMITTED | 25 | rolled back; both copies restored to 10 | 10 → 25 | not sampled | 12 / 12 |
| READ COMMITTED | 10 | rolled back; both copies restored to 10 | 10 → 25 | not sampled | 12 / 12 |
| REPEATABLE READ | 10 | rolled back; both copies restored to 10 | 10 → 10 | not sampled | 12 / 12 |
| SERIALIZABLE | blocked, lock timeout 1205 | 10 | 10 → 10 | statement-level InnoDB lock timeout | 12 / 12 |

Latest distributed file with at least six case attempts: 2026-12-04T08-42-18.115Z-32dec3c2.jsonl.

| Case | Pair | Pass / attempted | Evidence |
| --- | --- | --- | --- |
| C1 | 1–2 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:8, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:20, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:32 |
| C1 | 1–3 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:44, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:56, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:68 |
| C2 | 1–2 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:11, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:23, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:35 |
| C2 | 1–3 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:47, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:59, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:71 |
| C3-same | 1–2 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:14, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:26, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:38 |
| C3-same | 1–3 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:50, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:62, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:74 |
| C3-different | 1–2 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:17, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:29, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:41 |
| C3-different | 1–3 | 3 / 3 | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:53, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:65, 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:77 |

## Multi-coordinator application cases

| Case | Run | Pair | Isolation | Coordinators | DB lock wait observed | Retries observed | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1 | 1 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:8 |
| C1 | 2 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:11 |
| C1 | 3 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:14 |
| C1 | 1 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:17 |
| C1 | 2 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:20 |
| C1 | 3 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:23 |
| C1 | 1 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:9 |
| C1 | 2 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:12 |
| C1 | 3 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:15 |
| C1 | 1 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:18 |
| C1 | 2 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:21 |
| C1 | 3 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:24 |
| C1 | 1 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:8 |
| C2 | 1 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:11 |
| C3-same | 1 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:14 |
| C3-different | 1 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:17 |
| C1 | 2 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:20 |
| C2 | 2 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:23 |
| C3-same | 2 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:26 |
| C3-different | 2 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:29 |
| C1 | 3 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:32 |
| C2 | 3 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:35 |
| C3-same | 3 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:38 |
| C3-different | 3 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:41 |
| C1 | 1 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:44 |
| C2 | 1 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:47 |
| C3-same | 1 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:50 |
| C3-different | 1 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:53 |
| C1 | 2 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:56 |
| C2 | 2 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:59 |
| C3-same | 2 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:62 |
| C3-different | 2 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:65 |
| C1 | 3 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:68 |
| C2 | 3 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-40-06.497Z-da4acd8e.jsonl:71 |
| C1 | 1 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:8 |
| C2 | 1 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:11 |
| C3-same | 1 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:14 |
| C3-different | 1 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:17 |
| C1 | 2 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:20 |
| C2 | 2 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:23 |
| C3-same | 2 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:26 |
| C3-different | 2 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:29 |
| C1 | 3 | 1–2 | READ COMMITTED | 1, 2 | not required (read/read) | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:32 |
| C2 | 3 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:35 |
| C3-same | 3 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:38 |
| C3-different | 3 | 1–2 | READ COMMITTED | 1, 2 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:41 |
| C1 | 1 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:44 |
| C2 | 1 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:47 |
| C3-same | 1 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:50 |
| C3-different | 1 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:53 |
| C1 | 2 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:56 |
| C2 | 2 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:59 |
| C3-same | 2 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:62 |
| C3-different | 2 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:65 |
| C1 | 3 | 1–3 | READ COMMITTED | 1, 3 | not required (read/read) | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:68 |
| C2 | 3 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:71 |
| C3-same | 3 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:74 |
| C3-different | 3 | 1–3 | READ COMMITTED | 1, 3 | true | 0 | Pass | 2026-12-04T08-42-18.115Z-32dec3c2.jsonl:77 |

## Supplementary DBMS isolation observations

| Case | Run | Fixture pair | DB | Isolation | Initial / first | Observed / second | Lock wait observed | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| I1 | 1 | 1–2 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:4 |
| I2 | 1 | 1–2 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:7 |
| I1 | 2 | 1–2 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:10 |
| I2 | 2 | 1–2 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:13 |
| I1 | 3 | 1–2 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:16 |
| I2 | 3 | 1–2 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:19 |
| I1 | 1 | 1–3 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:22 |
| I2 | 1 | 1–3 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:25 |
| I1 | 2 | 1–3 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:28 |
| I2 | 2 | 1–3 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:31 |
| I1 | 3 | 1–3 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:34 |
| I2 | 3 | 1–3 | 1 | READ UNCOMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:37 |
| I1 | 1 | 1–2 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:40 |
| I2 | 1 | 1–2 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:43 |
| I1 | 2 | 1–2 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:46 |
| I2 | 2 | 1–2 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:49 |
| I1 | 3 | 1–2 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:52 |
| I2 | 3 | 1–2 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:55 |
| I1 | 1 | 1–3 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:58 |
| I2 | 1 | 1–3 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:61 |
| I1 | 2 | 1–3 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:64 |
| I2 | 2 | 1–3 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:67 |
| I1 | 3 | 1–3 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:70 |
| I2 | 3 | 1–3 | 1 | READ COMMITTED | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:73 |
| I1 | 1 | 1–2 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:76 |
| I2 | 1 | 1–2 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:79 |
| I1 | 2 | 1–2 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:82 |
| I2 | 2 | 1–2 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:85 |
| I1 | 3 | 1–2 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:88 |
| I2 | 3 | 1–2 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:91 |
| I1 | 1 | 1–3 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:94 |
| I2 | 1 | 1–3 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:97 |
| I1 | 2 | 1–3 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:100 |
| I2 | 2 | 1–3 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:103 |
| I1 | 3 | 1–3 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:106 |
| I2 | 3 | 1–3 | 1 | REPEATABLE READ | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:109 |
| I1 | 1 | 1–2 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:112 |
| I2 | 1 | 1–2 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:115 |
| I1 | 2 | 1–2 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:118 |
| I2 | 2 | 1–2 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:121 |
| I1 | 3 | 1–2 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:124 |
| I2 | 3 | 1–2 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:127 |
| I1 | 1 | 1–3 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:130 |
| I2 | 1 | 1–3 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:133 |
| I1 | 2 | 1–3 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:136 |
| I2 | 2 | 1–3 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:139 |
| I1 | 3 | 1–3 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:142 |
| I2 | 3 | 1–3 | 1 | SERIALIZABLE | unknown | unknown | not sampled | Inconclusive | 2026-12-04T07-53-03.525Z-d1113d27.jsonl:145 |
| I1 | 1 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-54-34.545Z-d5d42d52.jsonl:4 |
| I1 | 1 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:4 |
| I2 | 1 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:7 |
| I1 | 2 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:10 |
| I2 | 2 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:13 |
| I1 | 3 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:16 |
| I2 | 3 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:19 |
| I1 | 1 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:22 |
| I2 | 1 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:25 |
| I1 | 2 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:28 |
| I2 | 2 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:31 |
| I1 | 3 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:34 |
| I2 | 3 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:37 |
| I1 | 1 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:40 |
| I2 | 1 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:43 |
| I1 | 2 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:46 |
| I2 | 2 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:49 |
| I1 | 3 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:52 |
| I2 | 3 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:55 |
| I1 | 1 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:58 |
| I2 | 1 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:61 |
| I1 | 2 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:64 |
| I2 | 2 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:67 |
| I1 | 3 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:70 |
| I2 | 3 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:73 |
| I1 | 1 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:76 |
| I2 | 1 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:79 |
| I1 | 2 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:82 |
| I2 | 2 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:85 |
| I1 | 3 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:88 |
| I2 | 3 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:91 |
| I1 | 1 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:94 |
| I2 | 1 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:97 |
| I1 | 2 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:100 |
| I2 | 2 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:103 |
| I1 | 3 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:106 |
| I2 | 3 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:109 |
| I1 | 1 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:112 |
| I2 | 1 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:115 |
| I1 | 2 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:118 |
| I2 | 2 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:121 |
| I1 | 3 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:124 |
| I2 | 3 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:127 |
| I1 | 1 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:130 |
| I2 | 1 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:133 |
| I1 | 2 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:136 |
| I2 | 2 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:139 |
| I1 | 3 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:142 |
| I2 | 3 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T07-55-26.367Z-a52dc557.jsonl:145 |
| I1 | 1 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | false | Inconclusive | 2026-12-04T08-00-52.911Z-b12e7cdd.jsonl:4 |
| I1 | 1 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:4 |
| I2 | 1 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:7 |
| I1 | 2 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:10 |
| I2 | 2 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:13 |
| I1 | 3 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:16 |
| I2 | 3 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:19 |
| I1 | 1 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:22 |
| I2 | 1 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:25 |
| I1 | 2 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:28 |
| I2 | 2 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:31 |
| I1 | 3 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:34 |
| I2 | 3 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:37 |
| I1 | 1 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:40 |
| I2 | 1 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:43 |
| I1 | 2 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:46 |
| I2 | 2 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:49 |
| I1 | 3 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:52 |
| I2 | 3 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:55 |
| I1 | 1 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:58 |
| I2 | 1 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:61 |
| I1 | 2 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:64 |
| I2 | 2 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:67 |
| I1 | 3 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:70 |
| I2 | 3 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:73 |
| I1 | 1 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:76 |
| I2 | 1 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:79 |
| I1 | 2 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:82 |
| I2 | 2 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:85 |
| I1 | 3 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:88 |
| I2 | 3 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:91 |
| I1 | 1 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:94 |
| I2 | 1 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:97 |
| I1 | 2 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:100 |
| I2 | 2 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:103 |
| I1 | 3 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:106 |
| I2 | 3 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:109 |
| I1 | 1 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:112 |
| I2 | 1 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:115 |
| I1 | 2 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:118 |
| I2 | 2 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:121 |
| I1 | 3 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:124 |
| I2 | 3 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:127 |
| I1 | 1 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:130 |
| I2 | 1 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:133 |
| I1 | 2 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:136 |
| I2 | 2 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:139 |
| I1 | 3 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:142 |
| I2 | 3 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-02-00.208Z-086fec25.jsonl:145 |
| I1 | 1 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:5 |
| I2 | 1 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:8 |
| I1 | 2 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:11 |
| I2 | 2 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:14 |
| I1 | 3 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:17 |
| I2 | 3 | 1–2 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:20 |
| I1 | 1 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:23 |
| I2 | 1 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:26 |
| I1 | 2 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:29 |
| I2 | 2 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:32 |
| I1 | 3 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:35 |
| I2 | 3 | 1–3 | 1 | READ UNCOMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:38 |
| I1 | 1 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:41 |
| I2 | 1 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:44 |
| I1 | 2 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:47 |
| I2 | 2 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:50 |
| I1 | 3 | 1–2 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:53 |
| I2 | 3 | 1–2 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:56 |
| I1 | 1 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:59 |
| I2 | 1 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:62 |
| I1 | 2 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:65 |
| I2 | 2 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:68 |
| I1 | 3 | 1–3 | 1 | READ COMMITTED | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:71 |
| I2 | 3 | 1–3 | 1 | READ COMMITTED | 10 | 25 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:74 |
| I1 | 1 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:77 |
| I2 | 1 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:80 |
| I1 | 2 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:83 |
| I2 | 2 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:86 |
| I1 | 3 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:89 |
| I2 | 3 | 1–2 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:92 |
| I1 | 1 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:95 |
| I2 | 1 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:98 |
| I1 | 2 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:101 |
| I2 | 2 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:104 |
| I1 | 3 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:107 |
| I2 | 3 | 1–3 | 1 | REPEATABLE READ | 10 | 10 | not sampled | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:110 |
| I1 | 1 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:113 |
| I2 | 1 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:116 |
| I1 | 2 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:119 |
| I2 | 2 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:122 |
| I1 | 3 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:125 |
| I2 | 3 | 1–2 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:128 |
| I1 | 1 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:131 |
| I2 | 1 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:134 |
| I1 | 2 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:137 |
| I2 | 2 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:140 |
| I1 | 3 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:143 |
| I2 | 3 | 1–3 | 1 | SERIALIZABLE | 10 | 10 | true | Pass | 2026-12-04T08-06-29.190Z-622874f6.jsonl:146 |

## Throughput and request latency

| Isolation | Run | Clients | Pair | Attempted ops/s | Acknowledged replicated writes/s | Mean ms | p95 ms | Success / fail | Retries | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| READ UNCOMMITTED | 1 | 5 | 1–2 | 34.294288563337616 | 6.858857712667524 | 143.332736 | 156.14890000000014 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:10 |
| READ UNCOMMITTED | 1 | 5 | 1–3 | 34.505649430551905 | 6.901129886110382 | 142.4712227999997 | 155.54889999999432 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:15 |
| READ COMMITTED | 1 | 5 | 1–2 | 33.514972418451286 | 6.702994483690257 | 145.39269839999977 | 161.50770000000193 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:20 |
| READ COMMITTED | 1 | 5 | 1–3 | 34.450673876540456 | 6.89013477530809 | 143.30706720000057 | 157.9099000000133 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:25 |
| REPEATABLE READ | 1 | 5 | 1–2 | 34.44313713603939 | 6.888627427207878 | 143.35839119999977 | 155.5390000000043 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:30 |
| REPEATABLE READ | 1 | 5 | 1–3 | 33.594777296794646 | 6.718955459358929 | 145.34311560000032 | 155.15570000000298 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:35 |
| SERIALIZABLE | 1 | 5 | 1–2 | 31.85824883718663 | 6.371649767437326 | 150.01246159999968 | 165.96839999999793 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:40 |
| SERIALIZABLE | 1 | 5 | 1–3 | 35.03774735651055 | 7.007549471302109 | 142.29482520000042 | 156.32610000000568 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:45 |
| READ UNCOMMITTED | 1 | 20 | 1–2 | 133.36639753060888 | 26.673279506121776 | 147.9169751000001 | 169.9328000000096 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:50 |
| READ UNCOMMITTED | 1 | 20 | 1–3 | 134.37948298353945 | 26.87589659670789 | 143.64170690000023 | 158.75400000001537 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:55 |
| READ COMMITTED | 1 | 20 | 1–2 | 138.64203866463015 | 27.72840773292603 | 142.52746759999985 | 160.94820000001346 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:60 |
| READ COMMITTED | 1 | 20 | 1–3 | 133.11681085347146 | 26.623362170694293 | 145.3078463000001 | 161.70900000000256 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:65 |
| REPEATABLE READ | 1 | 20 | 1–2 | 139.6473309994633 | 27.92946619989266 | 141.9452081000001 | 156.29809999998542 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:70 |
| REPEATABLE READ | 1 | 20 | 1–3 | 132.67312708729628 | 26.534625417459257 | 143.74478240000008 | 159.64000000001397 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:75 |
| SERIALIZABLE | 1 | 20 | 1–2 | 128.50989766525487 | 25.701979533050974 | 145.92969609999952 | 159.13349999999627 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:80 |
| SERIALIZABLE | 1 | 20 | 1–3 | 133.8608575552212 | 26.772171511044238 | 145.62595659999968 | 157.20509999996284 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:85 |
| READ COMMITTED | 2 | 5 | 1–2 | 34.383449732771815 | 6.876689946554364 | 142.76432560000197 | 156.59580000001006 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:90 |
| READ COMMITTED | 2 | 5 | 1–3 | 34.403057886901586 | 6.880611577380317 | 143.12214360000218 | 158.50210000004154 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:95 |
| REPEATABLE READ | 2 | 5 | 1–2 | 34.6479029516121 | 6.929580590322422 | 142.10221999999928 | 155.36650000000373 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:100 |
| REPEATABLE READ | 2 | 5 | 1–3 | 34.60768472498871 | 6.921536944997741 | 142.60622559999908 | 153.3511999999755 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:105 |
| SERIALIZABLE | 2 | 5 | 1–2 | 34.46341585028453 | 6.892683170056905 | 143.83172479999928 | 155.97430000000168 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:110 |
| SERIALIZABLE | 2 | 5 | 1–3 | 33.96274449949587 | 6.792548899899173 | 143.41111679999997 | 153.49719999998342 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:115 |
| READ UNCOMMITTED | 2 | 5 | 1–2 | 34.13728459202716 | 6.827456918405432 | 142.89186759999907 | 153.36739999998827 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:120 |
| READ UNCOMMITTED | 2 | 5 | 1–3 | 34.53611668278449 | 6.907223336556898 | 142.27207919999887 | 155.3564999999944 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:125 |
| READ COMMITTED | 2 | 20 | 1–2 | 125.5977921113881 | 25.11955842227762 | 147.0687211000002 | 170.17399999999907 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:130 |
| READ COMMITTED | 2 | 20 | 1–3 | 116.12505823381348 | 23.225011646762695 | 154.157952 | 165.37430000002496 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:135 |
| REPEATABLE READ | 2 | 20 | 1–2 | 139.12889396035354 | 27.82577879207071 | 142.16156589999986 | 156.39000000001397 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:140 |
| REPEATABLE READ | 2 | 20 | 1–3 | 132.76763698566575 | 26.55352739713315 | 143.70741039999987 | 158.6076999999932 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:145 |
| SERIALIZABLE | 2 | 20 | 1–2 | 128.72528563014544 | 25.74505712602909 | 145.64360770000053 | 158.7100999999675 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:150 |
| SERIALIZABLE | 2 | 20 | 1–3 | 136.8310562273834 | 27.36621124547668 | 143.64211550000218 | 160.56380000000354 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:155 |
| READ UNCOMMITTED | 2 | 20 | 1–2 | 138.79737900581432 | 27.75947580116286 | 142.00235579999665 | 155.9721000000136 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:160 |
| READ UNCOMMITTED | 2 | 20 | 1–3 | 128.06137110699748 | 25.6122742213995 | 149.83725990000042 | 164.95260000007693 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:165 |
| REPEATABLE READ | 3 | 5 | 1–2 | 33.778631629524284 | 6.755726325904857 | 144.43075920000393 | 156.2264000000432 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:170 |
| REPEATABLE READ | 3 | 5 | 1–3 | 32.757866287290184 | 6.5515732574580365 | 148.9289711999977 | 160.34239999996498 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:175 |
| SERIALIZABLE | 3 | 5 | 1–2 | 33.50941458395928 | 6.701882916791856 | 146.40373119999887 | 161.53599999996368 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:180 |
| SERIALIZABLE | 3 | 5 | 1–3 | 32.7001430238856 | 6.54002860477712 | 144.97230920000283 | 156.56460000004154 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:185 |
| READ UNCOMMITTED | 3 | 5 | 1–2 | 34.32671222773356 | 6.865342445546712 | 143.81991719999908 | 161.87879999994766 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:190 |
| READ UNCOMMITTED | 3 | 5 | 1–3 | 33.102148808776825 | 6.620429761755365 | 144.01232080000312 | 155.61660000006668 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:195 |
| READ COMMITTED | 3 | 5 | 1–2 | 31.958519171589796 | 6.391703834317959 | 150.37287120000553 | 160.4081999999471 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:200 |
| READ COMMITTED | 3 | 5 | 1–3 | 34.65318297455906 | 6.930636594911812 | 143.04429479999888 | 153.8342999999877 | 250 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:205 |
| REPEATABLE READ | 3 | 20 | 1–2 | 138.86277497259445 | 27.77255499451889 | 142.6060843999977 | 161.84909999999218 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:210 |
| REPEATABLE READ | 3 | 20 | 1–3 | 137.03382019348422 | 27.406764038696842 | 142.2796521999993 | 158.18169999995735 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:215 |
| SERIALIZABLE | 3 | 20 | 1–2 | 128.95589786955986 | 25.791179573911975 | 145.48464150000294 | 157.77840000006836 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:220 |
| SERIALIZABLE | 3 | 20 | 1–3 | 131.40376194778864 | 26.280752389557726 | 144.40271939999937 | 159.0698000000557 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:225 |
| READ UNCOMMITTED | 3 | 20 | 1–2 | 136.221664906094 | 27.2443329812188 | 143.02205579999892 | 162.72869999997783 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:230 |
| READ UNCOMMITTED | 3 | 20 | 1–3 | 131.59709391505683 | 26.319418783011365 | 145.02861479999777 | 172.3188000000082 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:235 |
| READ COMMITTED | 3 | 20 | 1–2 | 136.99883207125654 | 27.399766414251307 | 144.50932919999747 | 160.91659999999683 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:240 |
| READ COMMITTED | 3 | 20 | 1–3 | 123.9939010871877 | 24.79878021743754 | 149.827627600002 | 171.52330000000075 | 1000 / 0 | 0 | Pass | 2026-12-04T08-47-10.490Z-6289766a.jsonl:245 |

## Blocked execution and retained fixtures

| Suite / event | Reason / code | Verdict | Evidence |
| --- | --- | --- | --- |
| distributed-writes | TEST_LAB_KEY unavailable; protected writes not attempted | Inconclusive | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:5 |
| throughput | TEST_LAB_KEY unavailable; measured workload not started | Inconclusive | 2026-12-04T08-04-52.891Z-a090e6cc.jsonl:4 |
| distributed-writes | TEST_LAB_KEY unavailable; protected writes not attempted | Inconclusive | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:6 |
| distributed | ERR_ASSERTION | Inconclusive | 2026-12-04T08-39-08.369Z-7970af61.jsonl:4 |
| distributed | ERR_ASSERTION | Inconclusive | 2026-12-04T08-39-14.320Z-ef28e2a2.jsonl:4 |
| distributed | ERR_ASSERTION | Inconclusive | 2026-12-04T08-39-33.457Z-87051f5a.jsonl:4 |
| distributed | ERR_ASSERTION | Inconclusive | 2026-12-04T08-39-49.701Z-ce7552b4.jsonl:4 |
| cleanup-retained | pending recovery could resurrect deleted fixture; manual reconciliation required | Inconclusive | 2026-12-04T09-08-32.265Z-cd3e694e.jsonl:7 |

## Supplementary recovery-concurrency experiments (R5-R8)

| Case | Run | Pair | Outage node | Lock wait observed | Outcome / note | Verdict | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R5-same | 1 | 1–2 | 1 | true | replicated= | Inconclusive | 2026-12-04T09-08-32.265Z-cd3e694e.jsonl:8 |
| R5-same | 1 | 1–2 | 1 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:8 |
| R5-same | 2 | 1–2 | 1 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:11 |
| R5-same | 3 | 1–2 | 1 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:14 |
| R5-different | 1 | 1–2 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:17 |
| R5-different | 2 | 1–2 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:20 |
| R5-different | 3 | 1–2 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:23 |
| R5-same | 1 | 1–3 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:26 |
| R5-same | 2 | 1–3 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:29 |
| R5-same | 3 | 1–3 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:32 |
| R5-different | 1 | 1–3 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:35 |
| R5-different | 2 | 1–3 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:38 |
| R5-different | 3 | 1–3 | 1 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:41 |
| R6-same | 1 | 1–2 | 2 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:44 |
| R6-same | 2 | 1–2 | 2 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:47 |
| R6-same | 3 | 1–2 | 2 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:50 |
| R6-different | 1 | 1–2 | 2 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:53 |
| R6-different | 2 | 1–2 | 2 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:56 |
| R6-different | 3 | 1–2 | 2 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:59 |
| R6-same | 1 | 1–3 | 3 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:62 |
| R6-same | 2 | 1–3 | 3 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:65 |
| R6-same | 3 | 1–3 | 3 | true | replicated=52.00/52.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:68 |
| R6-different | 1 | 1–3 | 3 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:71 |
| R6-different | 2 | 1–3 | 3 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:74 |
| R6-different | 3 | 1–3 | 3 | true | replicated=41.00/41.00 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:77 |
| R7 | 1 | 1–2 | 1 | not applicable | stale_overwrite_inconsistent | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:80 |
| R7 | 2 | 1–2 | 1 | not applicable | stale_overwrite_inconsistent | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:83 |
| R7 | 3 | 1–2 | 1 | not applicable | stale_overwrite_inconsistent | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:86 |
| R7 | 1 | 1–3 | 1 | not applicable | stale_overwrite_inconsistent | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:89 |
| R7 | 2 | 1–3 | 1 | not applicable | stale_overwrite_inconsistent | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:92 |
| R7 | 3 | 1–3 | 1 | not applicable | stale_overwrite_inconsistent | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:95 |
| R8 | 1 | 1–2 | 1 | true | consistent_300 | Pass | 2026-12-04T09-11-03.751Z-d5e03ce1.jsonl:98 |

## Cleanup and existing-suite verification

| Check | Result | Evidence |
| --- | --- | --- |
| legacy-suite-restored | Node 1 trip 1 restored; suite exit 0 | 2026-12-04T08-02-41.678Z-01cbdcf9.jsonl:2 |
| legacy-suite-restored | Node 2 trip 1 restored; suite exit 0 | 2026-12-04T08-02-41.678Z-01cbdcf9.jsonl:3 |
| legacy-suite-restored | Node 3 trip 1 restored; suite exit 0 | 2026-12-04T08-02-41.678Z-01cbdcf9.jsonl:4 |
| cleanup-audit | 206 owned fixtures checked; Pass | 2026-12-04T08-07-37.007Z-2a67ace5.jsonl:1 |
| cleanup-audit | 301 owned fixtures checked; Fail | 2026-12-04T09-02-24.719Z-8cfb3d0c.jsonl:1 |
| cleanup-audit | 301 owned fixtures checked; Pass | 2026-12-04T09-04-21.230Z-8938dae4.jsonl:1 |
| cleanup-audit | 333 owned fixtures checked; Pass | 2026-12-04T09-21-53.406Z-addce92f.jsonl:1 |

Runner transcripts: existing-suite-final.log (34 passed), final-experiments.log (58 passed, 18 protected write cases skipped), throughput-preflight.log (blocked before workload). Earlier failed setup and missing-inspection attempts remain visible above and in their original logs.

## Counts of all attempts

| Suite | Pass | Fail | Inconclusive |
| --- | --- | --- | --- |
| distributed | 58 | 0 | 0 |
| isolation | 133 | 0 | 61 |
| throughput | 48 | 0 | 0 |
| recovery-concurrency | 31 | 0 | 1 |
