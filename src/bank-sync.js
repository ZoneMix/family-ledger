// src/bank-sync.js: pulls new entries through whatever bank connectors Actual has, then
// refreshes the payload. Its timer is its own, apart from the refresh interval (server.js).

const SYNC_TIMEOUT_MS = 90000;

// 1 account, with a limit of its own. It answers with a record instead of throwing, so the
// first failure does not stop the rest.
async function syncOneAccount(actual, { id, name }) {
  const started = Date.now();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('account sync timed out')), SYNC_TIMEOUT_MS);
  });
  try {
    await Promise.race([actual.syncBank(id), timeout]);
    return { id, name, ok: true, durationMs: Date.now() - started };
  } catch (err) {
    return { id, name, ok: false, error: err.message, durationMs: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

// One after the other: a slow connector cannot slow the others, and the log keeps its order.
// Manual accounts are left in, because Actual does nothing for them.
async function syncAccounts(actual, log) {
  const results = [];
  for (const account of (await actual.accounts()).filter(a => !a.closed)) {
    const r = await syncOneAccount(actual, account);
    results.push(r);
    log(r.ok ? `  ✓ ${r.name} (${r.durationMs}ms)` : `  ✗ ${r.name}: ${r.error}`);
  }
  return results;
}

function statusOf(results) {
  const failed = results.filter(r => !r.ok).length;
  if (!results.length) return 'none';
  if (!failed) return 'ok';
  return failed === results.length ? 'failed' : 'partial';
}

export function createBankSyncEngine({ actual, refreshEngine, log }) {
  let syncing = false;

  const record = (started, { status, error, results }) => refreshEngine.setBankSyncTelemetry({
    lastSyncAt: new Date().toISOString(), lastSyncStatus: status, lastSyncError: error, lastSyncDurationMs: Date.now() - started, results,
  });

  async function runBankSyncCycle() {
    if (syncing) return { skipped: true };
    syncing = true;
    const started = Date.now();
    try {
      log('bank sync cycle started');
      const results = await syncAccounts(actual, log);
      const failed = results.filter(r => !r.ok);
      const status = statusOf(results);
      record(started, {
        status, results,
        error: failed.length ? `${failed.length} of ${results.length} failed: ${failed.map(r => r.name).join(', ')}` : null,
      });
      return { ok: status === 'ok', status, results };
    } catch (err) {
      log('bank sync cycle FAILED at top level:', err.message);
      record(started, { status: 'failed', error: err.message, results: [] });
      return { ok: false, status: 'failed', error: err.message };
    } finally {
      // After the record, so the payload says how this very sync went.
      await refreshEngine.refresh();
      syncing = false;
    }
  }

  return { runBankSyncCycle, isSyncing: () => syncing };
}
