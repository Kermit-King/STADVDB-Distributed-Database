# Final experimental validation plan

The user's final-validation specification is the authority. These are testing and configuration changes only; production algorithms and existing logs remain untouched.

Design: use existing HTTP routes on three independently deployed coordinators for C1–C3 and throughput; use existing MySQL2 pools with independent connections for supplementary I1/I2. No public instrumentation routes. Fixture rows use UUID markers and normal Node 1 AUTO_INCREMENT allocation, with fragment collision checks before commit. Every case gets a fresh fixture and verifies both physical copies. SQL cleanup only touches rows owned by the current fixture; unresolved recovery entries prevent cleanup so replay cannot resurrect deleted fixtures.

Database overlap: hold a test-owned Node 1 row lock, start independent HTTP writers, query InnoDB transaction/wait tables until the fixture's competing locking reads are visible, then release. C2 holds the fragment lock after Node 1 has been updated, allowing a controlled read of the old committed value while the writer is blocked. Missing privileges or missed observations yield Inconclusive overlap, never fabricated proof. Request clocks and server durations cannot independently establish database overlap.

Isolation: I1 uses an uncommitted update and rollback; I2 reads twice around another connection's write. SERIALIZABLE blocking is resolved by ending A before awaiting B. Session lock timeouts and client query timeouts bound all waits. Record effective session isolation on the actual independent connections. These are single-DBMS experiments, not distributed guarantees.

Throughput: deterministic 80/20 read/write workload, independent coordinators, identical fresh values, separate warm-up, 5 and 20 workers, all isolation levels. Count attempted requests and acknowledged replicated writes; do not equate response latency to throughput or partial replication to success.

Implementation and verification checklist:

- [x] Shared evidence, safe fixtures, preflight and database observation helpers.
- [x] Implement C1/C2/C3 same-field and different-field suites, three runs for each fragment.
- [x] Implement and execute I1/I2, four levels, three runs on both fragment relationships.
- [x] Implement controlled optional throughput runner.
- [x] Typecheck, existing tests, fresh review, live executions where configuration permits.
- [x] Raw JSONL evidence and generated tables/index; blocked executions remain Inconclusive.
- [ ] Complete distributed C2/C3 and throughput execution: blocked on private TEST_LAB_KEY. DB lock inspection also needs observation privileges for application cases.

Decisions: optional phantom experiment deferred behind required experiments. Requested isolation in HTTP metadata is reported separately from directly observed MySQL isolation. Deadlocks are unknown without server-side error telemetry; retries are derived from successful response attempts. No automatic application recovery replay. No commits or deployment changes are needed.

Verification ledger: the first isolation run exposed a six-column/seven-placeholder fixture INSERT; its attempts are retained as Inconclusive and all allocated rows were cleaned. The corrected first full matrix observed expected values, with twelve SERIALIZABLE cases Inconclusive because wait-table privileges were denied. A subsequent full matrix uses expected one-second SQL lock-timeout probes and passes all 48 cases. The fresh review found ambiguous HTTP cleanup, C2 timing overclaim, infrastructure misclassification, and unvalidated benchmark write metadata; all four were addressed. The unchanged full existing suite plus evidence checks passes 34 tests; its trip-1 borough changes were snapshotted and restored on all three physical databases.
