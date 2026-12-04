# Running the final validation experiments

These scripts test the existing backend and MySQL implementation. They do not generate a submission report. Original logs and suites are preserved. New suites are opt-in and execute sequentially; do not run the suites in parallel with other experiments.

Run from the repository root in PowerShell. Use the private root `.env` for the existing `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `NODE1_HOST`, `NODE1_PORT`, `NODE2_HOST`, `NODE2_PORT`, `NODE3_HOST`, and `NODE3_PORT`. Point all three at the authorized test environment. They must identify different MySQL servers, each with an InnoDB `trips` table and the existing `Recovery_Log` table. The account needs SELECT/INSERT/UPDATE/DELETE for fixtures and access to `information_schema.innodb_trx`, `performance_schema.data_locks`, and `performance_schema.data_lock_waits` for lock evidence. Missing observation access makes overlap Inconclusive.

```powershell
npm.cmd ci --prefix server --ignore-scripts
$env:RUN_EXPERIMENTS = '1'
$env:EXPERIMENT_REPETITIONS = '3'
$env:COORDINATOR_1_URL = 'http://ccscloud2.dlsu.edu.ph:10214'
$env:COORDINATOR_2_URL = 'http://ccscloud2.dlsu.edu.ph:10215'
$env:COORDINATOR_3_URL = 'http://ccscloud2.dlsu.edu.ph:10216'
```

For C2/C3 and throughput, configure `TEST_LAB_KEY` privately in the root `.env` or process environment. Do not include its value in terminal transcripts, tracked configuration, or logs. All three deployed coordinators must already have Test Lab enabled and accept that key. Scripts always mark HTTP mutations as Test Lab requests and verify existing authorization; they do not bypass the guard. Without a local key, C1 still executes and write cases are skipped with an explicit blocked evidence record.

```powershell
# P0: 24 cases = 3 repetitions × 2 fragments × (C1, C2, C3-same, C3-different)
npm.cmd --prefix server test -- tests/distributed-concurrency.test.ts --maxWorkers=1 --bail=1 2>&1 |
  Tee-Object -FilePath "logs/distributed-$((Get-Date).ToString('yyyyMMdd-HHmmss')).log"

# P1: 48 cases = 3 repetitions × 4 levels × 2 fixture pairs × (I1, I2)
npm.cmd --prefix server test -- tests/isolation.test.ts --maxWorkers=1 --bail=1 2>&1 |
  Tee-Object -FilePath "logs/isolation-$((Get-Date).ToString('yyyyMMdd-HHmmss')).log"

# P2: optional, 48 cells; fixed operations, 80% reads / 20% writes
$env:RUN_THROUGHPUT = '1'
$env:BENCH_OPERATIONS_PER_CLIENT = '50'
$env:BENCH_WARMUP_PER_CLIENT = '10'
npm.cmd --prefix server test -- tests/throughput.test.ts --maxWorkers=1 --bail=1 2>&1 |
  Tee-Object -FilePath "logs/throughput-$((Get-Date).ToString('yyyyMMdd-HHmmss')).log"

# P3: supplementary recovery-concurrency experiments (R5-R8); requires BatchMode SSH
# access to stop/start only the MySQL service on each node (NODE1/2/3_SSH_PORT, SSH_HOST)
$env:RUN_RECOVERY_CONCURRENCY = '1'
npm.cmd --prefix server test -- tests/recovery-concurrency.test.ts --maxWorkers=1 --bail=1 2>&1 |
  Tee-Object -FilePath "logs/recovery-concurrency-$((Get-Date).ToString('yyyyMMdd-HHmmss')).log"

# Rebuild factual results tables and the raw-evidence line index
node --import tsx server/tests/experiments/summarize.ts

# Read-only final check of every exact fixture ID/UUID from the logs
node --import tsx server/tests/experiments/audit-cleanup.ts

# Local validation; disable live experimental suites before the existing suite
Remove-Item Env:RUN_EXPERIMENTS -ErrorAction SilentlyContinue
Remove-Item Env:RUN_THROUGHPUT -ErrorAction SilentlyContinue
Remove-Item Env:RUN_RECOVERY_CONCURRENCY -ErrorAction SilentlyContinue
node server/node_modules/typescript/bin/tsc -p server/tsconfig.experiments.json
# Runs the full existing suite and restores the trip-1 borough it changes
node --import tsx server/tests/experiments/verify-existing.ts
```

For a smoke test, use `EXPERIMENT_REPETITIONS=1` and `-t` to select a single case. Restore repetitions to 3 for submitted evidence. Vitest can report a case as passed while its evidence verdict is Inconclusive if a required lock-wait observation was unavailable. Use the evidence verdict, not runner success, when counting established results. An assertion failure is Fail; transport, privilege, setup, or other infrastructure errors are Inconclusive and still fail the runner. `--bail=1` prevents repeating a setup defect across a whole matrix.

Each suite writes a unique append-only `logs/experimental/*.jsonl`. Records include UTC timestamps, local commit and dirty-tree status, preflight physical server UUIDs and directly measured session isolation, initial/observed/final/restored values, request metadata and clocks, lock-wait transaction IDs and sessions when visible, per-fixture recovery entries, and cleanup evidence. HTTP clocks use a monotonic clock within one runner process; they cannot be compared across files. HTTP metadata reports application transaction IDs and requested isolation, not independently measured session isolation. InnoDB wait samples provide effective isolation for the actual waiting application transactions. Read-only transactions may not have an allocated InnoDB transaction ID; their MySQL connection IDs are recorded for I1/I2.

C1 uses two coordinators and requires exactly one attempted physical database per read. C2 gates the fragment row so the writer has updated Node 1 without committing; it reads through the other coordinator while that writer is observed waiting. C3 gates Node 1 until two actual application transactions wait on the same fixture key, then checks same-field outcomes and preservation of independent field updates. The gate deliberately increases contention: this is a controlled correctness experiment, not normal latency measurement. Server-side transaction start/commit timestamps are not exposed; client request intervals and server durations are retained without claiming exact commit times.

I1/I2 run on Node 1 using independent database connections. Both fragment relationships are represented by separately verified fixtures, but the anomaly experiment itself is single-DBMS. I2 intentionally changes only Node 1 through SQL, records the local committed result, then restores and verifies equivalent physical copies. SERIALIZABLE blocking is normally resolved by ending the blocking transaction before awaiting the blocked operation. If observation privileges are unavailable, B uses a one-second InnoDB lock-wait timeout: errno 1205 supplies direct blocking evidence; the exact blocked statement is recorded and repeated after A ends. I1 then observes the committed value after A rolls back; I2 retries and commits B after A finishes its second read and commits. Probe retries are explicitly counted and are separate from application retries. These observations characterize MySQL guarantees and must not be counted as distributed application executions.

Throughput uses one hot replicated fixture per cell, rotates isolation order between repetitions, and sends requests round-robin through all three coordinators. Warm-up drains before resetting both copies. Measured wall time includes all completed requests (closed-loop fixed operations). Fifty requests per client yield 40 reads and 10 writes. Use multiples of five to retain an exact 80/20 mix. Attempted ops/s counts every request; acknowledged replicated writes/s requires HTTP 200, both expected replication nodes, and no pending recovery. Failure, retry, and latency observations remain in raw logs; retries on failed operations and deadlocks are unknown without application error logs. Compare all repetitions, not just the best cell. Acknowledged writes are not an independent audit of every intermediate durable commit.

Fixtures use normal Node 1 AUTO_INCREMENT allocation plus a UUID borough marker; no seeded row is intentionally changed. Allocation advances AUTO_INCREMENT, and application writes can add normal telemetry events. Initial values are equivalent across trials, not a restoration of the entire database cache, ID sequence, or telemetry history. Setup checks for ID collisions on both fragments before committing, inserts only the owning fragment, and verifies physical copies. Cleanup matches both allocated ID and UUID marker and refuses removal if recovery could replay a fixture mutation. Cleanup-retained records identify rows needing reconciliation; no automatic cluster-wide recovery replay is performed. Interrupted processes cannot guarantee cleanup: consult fixture-owned and cleanup records before rerunning, and reconcile only rows with the exact logged marker.

Optional phantom reads are deferred. No throughput ranking or distributed write-concurrency conclusion should be claimed without completed corresponding evidence.

Source-review finding for the student team: the normal UPDATE path commits Node 1 before committing its fragment (`server/src/services/replication.ts:520–521`). Its catch block (`:599`) attempts rollbacks, which cannot undo a completed Node 1 commit. A failure between those commits is an unverified partial-commit window. The new experiments do not inject that failure, and no production fix was made. The deployed application commit is also unverified because the existing health API does not expose build provenance.
