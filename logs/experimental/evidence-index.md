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

Latest distributed file with at least six case attempts: 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl.

| Case | Pair | Pass / attempted | Evidence |
| --- | --- | --- | --- |
| C1 | 1–2 | 3 / 3 | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:9, 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:12, 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:15 |
| C1 | 1–3 | 3 / 3 | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:18, 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:21, 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:24 |
| C2 | 1–2 | not executed | See blocked-execution records |
| C2 | 1–3 | not executed | See blocked-execution records |
| C3-same | 1–2 | not executed | See blocked-execution records |
| C3-same | 1–3 | not executed | See blocked-execution records |
| C3-different | 1–2 | not executed | See blocked-execution records |
| C3-different | 1–3 | not executed | See blocked-execution records |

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

No completed throughput measurements. No isolation level can be ranked by throughput from these logs.

## Blocked execution and retained fixtures

| Suite / event | Reason / code | Verdict | Evidence |
| --- | --- | --- | --- |
| distributed-writes | TEST_LAB_KEY unavailable; protected writes not attempted | Inconclusive | 2026-12-04T07-55-19.544Z-1b819bc1.jsonl:5 |
| throughput | TEST_LAB_KEY unavailable; measured workload not started | Inconclusive | 2026-12-04T08-04-52.891Z-a090e6cc.jsonl:4 |
| distributed-writes | TEST_LAB_KEY unavailable; protected writes not attempted | Inconclusive | 2026-12-04T08-06-24.796Z-3c85c1b7.jsonl:6 |

## Cleanup and existing-suite verification

| Check | Result | Evidence |
| --- | --- | --- |
| legacy-suite-restored | Node 1 trip 1 restored; suite exit 0 | 2026-12-04T08-02-41.678Z-01cbdcf9.jsonl:2 |
| legacy-suite-restored | Node 2 trip 1 restored; suite exit 0 | 2026-12-04T08-02-41.678Z-01cbdcf9.jsonl:3 |
| legacy-suite-restored | Node 3 trip 1 restored; suite exit 0 | 2026-12-04T08-02-41.678Z-01cbdcf9.jsonl:4 |
| cleanup-audit | 206 owned fixtures checked; Pass | 2026-12-04T08-07-37.007Z-2a67ace5.jsonl:1 |

Runner transcripts: existing-suite-final.log (34 passed), final-experiments.log (58 passed, 18 protected write cases skipped), throughput-preflight.log (blocked before workload). Earlier failed setup and missing-inspection attempts remain visible above and in their original logs.

## Counts of all attempts

| Suite | Pass | Fail | Inconclusive |
| --- | --- | --- | --- |
| distributed | 12 | 0 | 0 |
| isolation | 133 | 0 | 61 |
| throughput | 0 | 0 | 0 |
