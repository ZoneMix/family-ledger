// How fresh the bank data is, in words. Pure.
const MINUTE_MS = 60000;
const LATE_MIN = 360;   // the server syncs every 2 hours unless told otherwise, so 6 is late

function agoText(iso, now) {
  const min = Math.floor((now - Date.parse(iso)) / MINUTE_MS);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  return min < 1440 ? `${Math.floor(min / 60)}h ago` : `${Math.floor(min / 1440)}d ago`;
}

const stuckIn = (sync) => (sync?.results || []).filter(r => !r.ok);

// Something for a person to do: a feed that failed, or a sync that did. Budgets kept by
// hand never sync, so that alone is no trouble.
export const bankTrouble = (sync) => sync?.lastSyncStatus === 'failed' || stuckIn(sync).length > 0;

// sync: data.bankSync. { long, isOk, stuck, error }: stuck are the feeds that failed. The
// age is that of the last pull from the banks, not of the figures.
export function syncState(sync, now) {
  const stuck = stuckIn(sync);
  if (!sync?.lastSyncAt) return { long: 'Not synced yet', isOk: true, stuck, error: '' };
  const isFailed = sync.lastSyncStatus === 'failed';
  const isLate = now - Date.parse(sync.lastSyncAt) > LATE_MIN * MINUTE_MS;
  return {
    long: `${isFailed ? 'Failed' : 'Synced'} ${agoText(sync.lastSyncAt, now)}`,
    isOk: !isLate && !bankTrouble(sync), stuck,
    error: isFailed && !stuck.length ? sync.lastSyncError || '' : '',
  };
}
