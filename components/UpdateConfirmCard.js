import React from 'react';

export function compareVersions(v1, v2) {
  if (!v1 || !v2) return false;
  const a = String(v1).trim().split('.').map(Number);
  const b = String(v2).trim().split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const numA = a[i] || 0;
    const numB = b[i] || 0;
    if (numA > numB) return true;
    if (numA < numB) return false;
  }
  const intA = parseInt(String(v1).replace(/\.|\s/g, ''), 10);
  const intB = parseInt(String(v2).replace(/\.|\s/g, ''), 10);
  return intA >= intB;
}

export default function UpdateConfirmCard({ update, remoteVersion }) {
  const rawVersion = String(update?.version || '');
  const [rawCurrent, rawUpdater] = rawVersion.split(' UpdaterVer:');
  const currentVersion = (rawCurrent || '').trim();
  const updaterVersion = (rawUpdater || '').trim();
  const isUpdated = Boolean(remoteVersion && compareVersions(currentVersion, remoteVersion));
  const accentColor = isUpdated ? '#22c55e' : '#f59e0b';
  const latestRollback = update?.latest_rollback || null;
  const lastUpdatedValue = update?.last_updated || update?.updated_at;

  const formatVersionTag = (ver) => {
    if (!ver) return '-';
    const cleaned = String(ver).trim();
    return cleaned.startsWith('v') ? cleaned : `v${cleaned}`;
  };

  return (
    <article
      style={{
        minWidth: 0,
        padding: 16,
        borderRadius: 14,
        border: '1px solid rgba(148, 163, 184, 0.16)',
        borderLeft: `3px solid ${accentColor}`,
        background: 'rgba(15, 23, 42, 0.84)',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <span
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: 11,
                fontWeight: 600,
                padding: '2px 7px',
                borderRadius: 6,
                background: 'rgba(148, 163, 184, 0.12)',
                border: '1px solid rgba(148, 163, 184, 0.18)',
                color: '#cbd5e1',
              }}
            >
              #{update.outlet_id}
            </span>
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: '#f8fafc',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {update.outlet_name || `Outlet ${update.outlet_id}`}
            </span>
          </div>
        </div>

        <span
          style={{
            flexShrink: 0,
            padding: '3px 9px',
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.02em',
            background: isUpdated ? 'rgba(34, 197, 94, 0.12)' : 'rgba(245, 158, 11, 0.12)',
            border: `1px solid ${isUpdated ? 'rgba(34, 197, 94, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
            color: isUpdated ? '#86efac' : '#fcd34d',
          }}
        >
          {isUpdated ? 'Updated' : 'Needs sync'}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gap: 8,
          padding: '10px 12px',
          borderRadius: 10,
          background: 'rgba(2, 6, 23, 0.45)',
          border: '1px solid rgba(148, 163, 184, 0.12)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>Installed</span>
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 13,
              fontWeight: 700,
              color: isUpdated ? '#86efac' : '#fcd34d',
            }}
          >
            {currentVersion ? `v${currentVersion}` : '-'}
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>Server (version.txt)</span>
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 12,
              fontWeight: 600,
              color: '#38bdf8',
            }}
          >
            {remoteVersion ? `v${remoteVersion}` : '-'}
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>Updater</span>
          <span
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 12,
              color: '#cbd5e1',
            }}
          >
            {updaterVersion || '-'}
          </span>
        </div>
      </div>

      {latestRollback && (latestRollback.from_version || latestRollback.to_version) ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            padding: '8px 10px',
            borderRadius: 10,
            background: 'rgba(244, 63, 94, 0.08)',
            border: '1px solid rgba(244, 63, 94, 0.22)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: '#fda4af' }}>
              Rolled back: {formatVersionTag(latestRollback.from_version)} → {formatVersionTag(latestRollback.to_version)}
            </span>
          </div>
          {latestRollback.created_at ? (
            <span style={{ fontSize: 11, color: '#cbd5e1', fontVariantNumeric: 'tabular-nums' }}>
              {new Date(latestRollback.created_at).toLocaleString()}
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        style={{
          marginTop: 'auto',
          paddingTop: 4,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          fontSize: 11,
          color: '#64748b',
        }}
      >
        <span>Last check</span>
        <span style={{ color: '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
          {lastUpdatedValue ? new Date(lastUpdatedValue).toLocaleString() : '-'}
        </span>
      </div>
    </article>
  );
}
