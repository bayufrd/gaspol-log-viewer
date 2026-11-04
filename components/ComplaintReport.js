import React, { useState } from 'react';

const smallJsonStyle = {
    background: 'rgba(2, 6, 23, 0.72)',
    border: '1px solid rgba(148, 163, 184, 0.14)',
    borderRadius: 16,
    padding: 12,
    maxHeight: 180,
    overflow: 'auto',
    fontFamily: 'GeistMono, Courier New, monospace',
    fontSize: 12,
    color: '#cbd5e1',
};

function parseName(name = '') {
    const parts = name.split('_');
    if (parts.length < 3) return { outletId: '', outletName: name, version: '', reportedBy: '' };
    const outletId = parts[0] || '';
    const reportedBy = parts[parts.length - 1] || '';
    const version = parts[parts.length - 2] || '';
    const outletNameParts = parts.slice(2, parts.length - 2);
    const outletName = outletNameParts.join(' ').replace(/\s+/g, ' ').trim();
    return { outletId, outletName, version, reportedBy };
}

const CopyButton = ({ text, label = 'Copy' }) => {
    const handle = async () => {
        try {
            await navigator.clipboard.writeText(text);
        } catch (err) {
            console.error('Copy failed', err);
        }
    };
    return (
        <button className="btn btn-outline-light btn-sm" onClick={handle}>
            {label}
        </button>
    );
};

const JsonPanel = ({ title, data }) => {
    const text = (() => {
        try {
            return typeof data === 'string' ? data : JSON.stringify(data || {}, null, 2);
        } catch (e) {
            return String(data);
        }
    })();

    return (
        <div style={{ marginTop: 12 }}>
            <div className="d-flex justify-content-between align-items-center mb-2">
                <div style={{ fontSize: 12, fontWeight: 700, color: '#e2e8f0', letterSpacing: '0.04em' }}>{title}</div>
                <CopyButton text={text} label="Copy JSON" />
            </div>
            <div style={smallJsonStyle} className="complaint-json viewer-scroll">
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{text}</pre>
            </div>
        </div>
    );
};

const MetaBadge = ({ children, tone = 'default' }) => {
    const tones = {
        default: {
            color: '#dbeafe',
            border: 'rgba(148, 163, 184, 0.16)',
            background: 'rgba(15, 23, 42, 0.72)',
        },
        accent: {
            color: '#7dd3fc',
            border: 'rgba(56, 189, 248, 0.22)',
            background: 'rgba(8, 47, 73, 0.48)',
        },
    };
    const style = tones[tone] || tones.default;

    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '8px 10px',
                borderRadius: 999,
                fontSize: 11,
                color: style.color,
                border: `1px solid ${style.border}`,
                background: style.background,
            }}
        >
            {children}
        </span>
    );
};

const ComplaintReport = ({
    complaints = [],
    outlets = [],
    loading,
    loadingMore = false,
    loadMoreError = '',
    hasMore = false,
    total = 0,
    pageSize = 40,
    filters = { search: '', excludeUntitled: false },
    onFiltersChange,
    onLoadMore,
    onRetryLoadMore,
    onRefetch,
    progress,
    cardsLoaded,
}) => {
    const [expandedMap, setExpandedMap] = useState({});
    const [hideUntitled, setHideUntitled] = useState(Boolean(filters.excludeUntitled));
    const [search, setSearch] = useState(filters.search || '');
    const [showCount, setShowCount] = useState(0);

    // Remote Log Pull state
    const [selectedPullOutletId, setSelectedPullOutletId] = useState('');
    const [pullReason, setPullReason] = useState('Remote diagnostic pull (Cek bug / miss harga)');
    const [pullRequests, setPullRequests] = useState([]);
    const [pullSubmitting, setPullSubmitting] = useState(false);
    const [pullStatusMsg, setPullStatusMsg] = useState('');

    const outletOptions = React.useMemo(() => {
        const map = new Map();
        (outlets || []).forEach((item) => {
            if (item && item.outlet_id) {
                map.set(String(item.outlet_id), item.outlet_name || `Outlet ${item.outlet_id}`);
            }
        });
        for (let id = 1; id <= 18; id++) {
            const key = String(id);
            if (!map.has(key)) {
                map.set(key, `Outlet ${id}`);
            }
        }
        return Array.from(map.entries())
            .map(([id, name]) => ({ outlet_id: Number(id), outlet_name: name }))
            .sort((a, b) => a.outlet_id - b.outlet_id);
    }, [outlets]);

    const fetchPullRequests = React.useCallback(async () => {
        try {
            const baseUri = process.env.NEXT_PUBLIC_API_URL;
            if (!baseUri) return;
            const res = await fetch(`${baseUri}/complaint/pull-request`, { cache: 'no-store' });
            if (!res.ok) return;
            const json = await res.json();
            if (Array.isArray(json.data)) {
                setPullRequests(json.data);
            }
        } catch (err) {
            console.warn('Failed to fetch remote pull requests:', err);
        }
    }, []);

    React.useEffect(() => {
        fetchPullRequests();
    }, [fetchPullRequests]);

    const handleTriggerRemotePull = async () => {
        if (!selectedPullOutletId) {
            setPullStatusMsg('Pilih outlet terlebih dahulu.');
            return;
        }
        setPullSubmitting(true);
        setPullStatusMsg('');
        try {
            const baseUri = process.env.NEXT_PUBLIC_API_URL;
            const selectedOutlet = outletOptions.find((o) => String(o.outlet_id) === String(selectedPullOutletId));
            const res = await fetch(`${baseUri}/complaint/pull-request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    outlet_id: Number(selectedPullOutletId),
                    outlet_name: selectedOutlet?.outlet_name || `Outlet ${selectedPullOutletId}`,
                    reason: pullReason || 'Remote diagnostic pull',
                    requested_by: 'IT_LogViewer',
                }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            setPullStatusMsg(`Trigger berhasil! Outlet ${selectedOutlet?.outlet_name || selectedPullOutletId} akan otomatis mengirim log saat sync / buka aplikasi.`);
            await fetchPullRequests();
        } catch (err) {
            setPullStatusMsg(`Gagal mengirim trigger: ${err.message}`);
        } finally {
            setPullSubmitting(false);
        }
    };

    const handleCancelRemotePull = async (outletId) => {
        try {
            const baseUri = process.env.NEXT_PUBLIC_API_URL;
            await fetch(`${baseUri}/complaint/pull-request/${encodeURIComponent(outletId)}`, {
                method: 'DELETE',
            });
            await fetchPullRequests();
        } catch (err) {
            console.warn('Failed to cancel remote pull:', err);
        }
    };

    const toggleExpanded = (key) => {
        setExpandedMap((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    // The server applies the active filters; retain this guard for compatibility with older callers.
    const filtered = (complaints || []).filter((c) => {
        if (!hideUntitled) return true;
        const displayName = (c.name || c.title || '').toString().trim();
        return displayName && displayName.toLowerCase() !== 'untitled';
    });

    React.useEffect(() => {
        let mounted = true;
        const total = filtered.length;
        if (total === 0) {
            setShowCount(0);
            return;
        }
        if (showCount >= total) return;
        const step = 5;
        const interval = 120;
        if (showCount === 0) setShowCount(Math.min(total, step));
        let timeoutId;
        const revealNext = () => {
            if (!mounted) return;
            setShowCount((prev) => {
                if (prev >= total) return prev;
                timeoutId = setTimeout(revealNext, interval);
                return Math.min(total, prev + step);
            });
        };
        timeoutId = setTimeout(revealNext, interval);
        return () => {
            mounted = false;
            clearTimeout(timeoutId);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filtered.length]);

    return (
        <div className="complaint-report" style={{ width: '100%', minHeight: 400, display: 'flex', flexDirection: 'column', gap: 16, padding: 16 }}>
            <div className="toolbar-card" style={{ marginBottom: 0 }}>
                <div>
                    <div className="section-heading__eyebrow">
                        <i className="bi bi-bug-fill"></i>
                        Complaint Timeline
                    </div>
                    <div style={{ marginTop: 10 }}>
                        <h5 style={{ margin: 0, color: '#f8fafc' }}>Complaint incidents</h5>
                        <p style={{ margin: '6px 0 0', color: '#94a3b8' }}>
                            Review incoming reports, metadata, and cached payload snapshots in a structured dark layout.
                        </p>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    {typeof cardsLoaded === 'number' && (
                        <div className="chip-button is-active" style={{ cursor: 'default' }}>
                            <i className="bi bi-collection"></i>
                            {cardsLoaded} cards
                        </div>
                    )}
                    {progress && progress.total && (
                        <div className="chip-button" style={{ cursor: 'default' }}>
                            <i className="bi bi-hdd-network"></i>
                            {Math.round((progress.loaded || 0) / 1024)} KB
                        </div>
                    )}
                    <input
                        className="form-control form-control-sm"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && onFiltersChange) {
                                onFiltersChange({ search, excludeUntitled: hideUntitled });
                            }
                        }}
                        placeholder="Search complaints"
                        style={{ width: 180 }}
                    />
                    <button className="btn btn-outline-light btn-sm" onClick={() => {
                        const next = !hideUntitled;
                        setHideUntitled(next);
                        onFiltersChange && onFiltersChange({ search, excludeUntitled: next });
                    }}>
                        {hideUntitled ? 'Show all' : 'Hide untitled'}
                    </button>
                    <button className="btn btn-outline-light btn-sm" onClick={() => {
                        fetchPullRequests();
                        onRefetch && onRefetch();
                    }}>
                        Fetch again
                    </button>
                </div>
            </div>

            <div
                className="surface-card"
                style={{
                    borderRadius: 20,
                    padding: 16,
                    border: '1px solid rgba(56, 189, 248, 0.24)',
                    background: 'rgba(15, 23, 42, 0.78)',
                }}
            >
                <div className="d-flex justify-content-between align-items-center flex-wrap mb-2" style={{ gap: 10 }}>
                    <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#38bdf8' }}>
                            <i className="bi bi-cloud-arrow-down-fill me-2"></i>
                            Remote Pull Log Outlet (Tanpa Tunggu Kasir Klik Complaint)
                        </div>
                        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                            Pilih outlet yang ingin ditarik file log &amp; cash reconciliation-nya. Aplikasi kasir akan otomatis mengunggah 1x pada siklus sync (`timer1`) atau saat aplikasi dibuka.
                        </div>
                    </div>
                    <button className="btn btn-outline-info btn-sm" onClick={fetchPullRequests} type="button">
                        <i className="bi bi-arrow-clockwise me-1"></i>
                        Cek Status Antrean
                    </button>
                </div>

                <div className="d-flex flex-wrap align-items-center mt-2" style={{ gap: 10 }}>
                    <select
                        className="form-select form-select-sm"
                        style={{ width: 240, background: '#0f172a', color: '#f8fafc', borderColor: 'rgba(148, 163, 184, 0.28)' }}
                        value={selectedPullOutletId}
                        onChange={(e) => setSelectedPullOutletId(e.target.value)}
                    >
                        <option value="">-- Pilih Outlet --</option>
                        {outletOptions.map((o) => (
                            <option key={o.outlet_id} value={o.outlet_id}>
                                ID {o.outlet_id} · {o.outlet_name}
                            </option>
                        ))}
                    </select>
                    <input
                        className="form-control form-control-sm"
                        style={{ flex: 1, minWidth: 220, background: '#0f172a', color: '#f8fafc', borderColor: 'rgba(148, 163, 184, 0.28)' }}
                        value={pullReason}
                        onChange={(e) => setPullReason(e.target.value)}
                        placeholder="Catatan trigger (misal: Cek miss harga / selisih kas)"
                    />
                    <button
                        type="button"
                        className="btn btn-info btn-sm"
                        style={{ fontWeight: 700, color: '#082f49' }}
                        disabled={pullSubmitting || !selectedPullOutletId}
                        onClick={handleTriggerRemotePull}
                    >
                        {pullSubmitting ? 'Menjadwalkan...' : 'Tarik Log Outlet'}
                    </button>
                </div>

                {pullStatusMsg && (
                    <div style={{ marginTop: 10, fontSize: 12, color: '#7dd3fc' }}>
                        {pullStatusMsg}
                    </div>
                )}

                {pullRequests.length > 0 && (
                    <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {pullRequests.map((reqItem) => {
                            const isPending = reqItem.status === 'pending';
                            return (
                                <div
                                    key={reqItem.outlet_id}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '6px 12px',
                                        borderRadius: 999,
                                        fontSize: 11,
                                        background: isPending ? 'rgba(245, 158, 11, 0.14)' : 'rgba(34, 197, 94, 0.14)',
                                        border: `1px solid ${isPending ? 'rgba(245, 158, 11, 0.35)' : 'rgba(34, 197, 94, 0.35)'}`,
                                        color: isPending ? '#fde68a' : '#86efac',
                                    }}
                                >
                                    <span>
                                        <strong>ID {reqItem.outlet_id} ({reqItem.outlet_name})</strong>:{' '}
                                        {isPending ? '⏳ Menunggu Sync Outlet' : `✅ Terkirim (${reqItem.fulfilled_at ? new Date(reqItem.fulfilled_at).toLocaleTimeString() : 'Done'})`}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleCancelRemotePull(reqItem.outlet_id)}
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: '#cbd5e1',
                                            padding: 0,
                                            marginLeft: 4,
                                            cursor: 'pointer',
                                            fontSize: 12,
                                        }}
                                        title="Hapus dari daftar"
                                    >
                                        ✕
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {!loading && !progress?.error && filtered.length === 0 && (
                <div
                    className="alert text-info text-center rounded shadow-sm"
                    style={{
                        fontSize: 13,
                        padding: 14,
                        marginBottom: 0,
                        background: 'rgba(56, 189, 248, 0.08)',
                        borderColor: 'rgba(56, 189, 248, 0.22)',
                    }}
                >
                    No complaint data available
                </div>
            )}

            {progress?.error && !loading && (
                <div className="alert alert-danger text-center" style={{ marginBottom: 0 }}>
                    {progress.error}
                    <button className="btn btn-sm btn-outline-light ms-2" onClick={() => onRefetch && onRefetch()}>Retry</button>
                </div>
            )}

            <div className="viewer-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 4 }}>
                <div style={{ display: 'grid', gap: 14 }}>
                    {filtered.slice(0, showCount).map((c, i) => {
                        const key = c.id || c.name || `${i}`;
                        const expanded = !!expandedMap[key];
                        const { outletId, outletName, version, reportedBy } = parseName(c.name || '');
                        return (
                            <div
                                key={`${key}_${i}`}
                                className="surface-card complaint-card"
                                style={{
                                    borderRadius: 22,
                                    padding: 18,
                                    border: '1px solid rgba(148, 163, 184, 0.14)',
                                }}
                            >
                                <div className="d-flex justify-content-between align-items-start mb-3" style={{ gap: 12, flexWrap: 'wrap' }}>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontFamily: 'GeistMono, Courier New, monospace', fontSize: 14, fontWeight: 700, color: '#f8fafc' }}>
                                            {c.name || c.title}
                                        </div>
                                        <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 8, whiteSpace: 'pre-line' }}>
                                            {c.message || 'No message'}
                                        </div>
                                    </div>
                                    <div style={{ textAlign: 'right', fontSize: 12, color: '#94a3b8' }}>
                                        <div>{c.sent_at || ''}</div>
                                    </div>
                                </div>

                                <div className="d-flex" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                                    {outletId && <MetaBadge tone="accent">Outlet ID: {outletId}</MetaBadge>}
                                    {outletName && <MetaBadge>Outlet: {outletName}</MetaBadge>}
                                    {version && <MetaBadge>Version: {version}</MetaBadge>}
                                    {reportedBy && <MetaBadge>Reported by: {reportedBy}</MetaBadge>}
                                    <div style={{ marginLeft: 'auto' }}>
                                        <button className="btn btn-outline-light btn-sm" onClick={() => toggleExpanded(key)}>
                                            {expanded ? 'Hide details' : 'Expand details'}
                                        </button>
                                    </div>
                                </div>

                                {expanded && (
                                    <div style={{ marginTop: 16 }}>
                                        <JsonPanel title="log_last_outlet" data={c.log_last_outlet || {}} />
                                        <JsonPanel title="cache_transaction" data={c.cache_transaction || {}} />
                                        <JsonPanel title="cache_failed_transaction" data={c.cache_failed_transaction || {}} />
                                        <JsonPanel title="cache_success_transaction" data={c.cache_success_transaction || {}} />
                                        <JsonPanel title="cache_history_transaction" data={c.cache_history_transaction || {}} />
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {filtered.length > 0 && (
                <div className="d-flex justify-content-between align-items-center flex-wrap" style={{ gap: 10 }}>
                    <span style={{ color: '#94a3b8', fontSize: 12 }}>
                        Showing {filtered.length} of {total || filtered.length} complaints (page size {pageSize})
                    </span>
                    {loadingMore && <span className="text-info" style={{ fontSize: 12 }}>Loading more complaints...</span>}
                    {!loadingMore && loadMoreError && (
                        <span className="text-danger" style={{ fontSize: 12 }}>
                            {loadMoreError}
                            <button className="btn btn-outline-light btn-sm ms-2" onClick={() => onRetryLoadMore && onRetryLoadMore()}>Retry</button>
                        </span>
                    )}
                    {!loadingMore && !loadMoreError && hasMore && (
                        <button className="btn btn-outline-light btn-sm" onClick={() => onLoadMore && onLoadMore()}>Load more</button>
                    )}
                    {!loadingMore && !loadMoreError && !hasMore && <span style={{ color: '#64748b', fontSize: 12 }}>No more complaints</span>}
                </div>
            )}
        </div>
    );
};

export default ComplaintReport;
