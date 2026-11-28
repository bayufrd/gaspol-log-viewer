import React, { useState, useEffect, useRef, useCallback } from 'react';
import LogEntry from './LogWindowsEntry';
import UpdateConfirmCard, { compareVersions } from './UpdateConfirmCard';

const SEARCH_DEBOUNCE_MS = 350;
const GITHUB_RELEASES_URL = 'https://github.com/bayufrd/updater-app-pos/releases';

const LogWindowsViewer = ({ windowsLogsData = [], loading, loadingMore = false, hasMore = false, paginationSupported = true, onLoadMore, loadMoreError = '', onRetryLoadMore, visibleFields, onlyUpdateConfirm = false, error = '', searchTerm: controlledSearchTerm = '', onSearchChange }) => {
    const [searchTerm, setSearchTerm] = useState(controlledSearchTerm);
    const [filteredLogs, setFilteredLogs] = useState([]);
    const [updateConfirmData, setUpdateConfirmData] = useState([]);
    const [remoteVersion, setRemoteVersion] = useState(null);
    const [latestRelease, setLatestRelease] = useState(null);
    const [remoteVersionLoading, setRemoteVersionLoading] = useState(true);
    const [remoteVersionError, setRemoteVersionError] = useState('');
    const [releasesList, setReleasesList] = useState([]);
    const [showReleasesPanel, setShowReleasesPanel] = useState(false);
    const [updateStatusFilter, setUpdateStatusFilter] = useState('all');
    const [updateSearch, setUpdateSearch] = useState('');
    const [refreshingUpdate, setRefreshingUpdate] = useState(false);
    const logContainerRef = useRef(null);

    useEffect(() => {
        setSearchTerm(controlledSearchTerm);
    }, [controlledSearchTerm]);

    useEffect(() => {
        if (!onSearchChange || searchTerm === controlledSearchTerm) return undefined;
        const timer = window.setTimeout(() => {
            onSearchChange(searchTerm);
        }, SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [searchTerm, controlledSearchTerm, onSearchChange]);

    useEffect(() => {
        const filtered = onSearchChange
            ? windowsLogsData
            : windowsLogsData.filter((log) => {
                const logMessage = `${log.id} ${new Date(log.created_at).toLocaleString()} ${log.outlet_id} ${log.app_version} ${log.exception} ${log.source} ${log.additional_info} ${log.log_level} ${log.log_code} ${log.outlet_name} ${log.message}`;
                return logMessage.toLowerCase().includes(searchTerm.toLowerCase());
            });

        const makeKey = (l) => `${l.outlet_id}||${l.message}||${l.exception}||${l.source}||${l.additional_info}`;
        const groupsMap = new Map();
        for (const log of filtered) {
            const key = makeKey(log);
            if (!groupsMap.has(key)) groupsMap.set(key, []);
            groupsMap.get(key).push(log);
        }

        const groups = [];
        for (const [key, items] of groupsMap.entries()) {
            const sorted = [...items].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            const representative = sorted[0];
            groups.push({
                _groupKey: key,
                mergedCount: items.length,
                representativeTimestamp: representative.created_at,
                representative,
                mergedItems: sorted,
            });
        }

        groups.sort((a, b) => new Date(b.representativeTimestamp) - new Date(a.representativeTimestamp));
        setFilteredLogs(groups);
    }, [windowsLogsData, searchTerm, onSearchChange]);

    useEffect(() => {
        if (onlyUpdateConfirm || !onLoadMore || !hasMore) return undefined;
        const container = logContainerRef.current;
        const sentinel = container?.querySelector('[data-log-load-more]');
        if (!sentinel || typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting) onLoadMore();
        }, { root: container, rootMargin: '400px' });
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [filteredLogs.length, hasMore, onLoadMore, onlyUpdateConfirm]);

    const fetchUpdateConfirmData = useCallback(async () => {
        try {
            const baseUri = process.env.NEXT_PUBLIC_API_URL;
            const response = await fetch(`${baseUri}/update-confirm`);
            if (!response.ok) throw new Error('Data tidak ditemukan');
            const data = await response.json();
            setUpdateConfirmData(data.data || []);
        } catch (error) {
            console.error('Error fetching update confirm data:', error);
            setUpdateConfirmData([]);
        }
    }, []);

    useEffect(() => {
        fetchUpdateConfirmData();
    }, [fetchUpdateConfirmData]);

    const fetchRemoteVersion = useCallback(async (forceRefresh = false) => {
        setRemoteVersionLoading(true);
        setRemoteVersionError('');
        try {
            const baseUri = process.env.NEXT_PUBLIC_API_URL;
            if (!baseUri) {
                throw new Error('NEXT_PUBLIC_API_URL is not configured');
            }
            const query = forceRefresh ? '?refresh=1' : '';
            const relRes = await fetch(`${baseUri}/app-releases${query}`);
            if (!relRes.ok) {
                throw new Error(`Failed to fetch app releases (${relRes.status})`);
            }
            const relData = await relRes.json();
            const versions = Array.isArray(relData?.versions) ? relData.versions : [];
            setReleasesList(versions);
            const latestObj = relData?.latest || versions[0] || null;
            setLatestRelease(latestObj);
            const latestVer = latestObj?.version || null;
            setRemoteVersion(latestVer ? String(latestVer).trim() : null);
            if (!latestVer) {
                setRemoteVersionError('No published releases found on GitHub Releases');
            }
        } catch (err) {
            console.error('Error fetching remote version:', err);
            setRemoteVersion(null);
            setLatestRelease(null);
            setRemoteVersionError(err?.message || 'Failed to fetch releases');
        } finally {
            setRemoteVersionLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRemoteVersion();
    }, [fetchRemoteVersion]);

    const handleRefreshUpdateConfirm = useCallback(async () => {
        setRefreshingUpdate(true);
        try {
            await Promise.all([fetchUpdateConfirmData(), fetchRemoteVersion(true)]);
        } finally {
            setRefreshingUpdate(false);
        }
    }, [fetchUpdateConfirmData, fetchRemoteVersion]);

    if (onlyUpdateConfirm) {
        const sortedData = [...updateConfirmData].sort((a, b) => Number(a.outlet_id) - Number(b.outlet_id));
        const getCurrentVersion = (row) => String(row?.version || '').split(' UpdaterVer:')[0].trim();
        const isRowUpdated = (row) => Boolean(remoteVersion && compareVersions(getCurrentVersion(row), remoteVersion));
        const hasRollback = (row) => Boolean(row?.latest_rollback && (row.latest_rollback.from_version || row.latest_rollback.to_version));

        const updatedCount = remoteVersion ? sortedData.filter(isRowUpdated).length : 0;
        const needsSyncCount = remoteVersion ? sortedData.length - updatedCount : 0;
        const rolledBackCount = sortedData.filter(hasRollback).length;

        const query = updateSearch.trim().toLowerCase();
        const filteredUpdateRows = sortedData.filter((row) => {
            if (updateStatusFilter === 'updated' && !isRowUpdated(row)) return false;
            if (updateStatusFilter === 'needs_sync' && isRowUpdated(row)) return false;
            if (updateStatusFilter === 'rolled_back' && !hasRollback(row)) return false;
            if (!query) return true;
            const rb = row.latest_rollback;
            const hay = `${row.outlet_id || ''} ${row.outlet_name || ''} ${row.version || ''} ${rb?.from_version || ''} ${rb?.to_version || ''}`.toLowerCase();
            return hay.includes(query);
        });

        return (
            <div className="viewer-panel" style={{ flex: 1, minHeight: 0, height: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div
                    style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 14,
                        paddingBottom: 14,
                        borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
                    }}
                >
                    <div style={{ minWidth: 240, flex: '1 1 320px' }}>
                        <div className="section-heading__eyebrow">
                            <i className="bi bi-arrow-repeat"></i>
                            Update Sync Status
                        </div>
                        <p className="section-heading__description" style={{ marginTop: 8, marginBottom: 0 }}>
                            Monitor version rollout status for each Windows client outlet.
                        </p>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                        <div
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: '8px 12px',
                                borderRadius: 10,
                                background: 'rgba(2, 6, 23, 0.5)',
                                border: '1px solid rgba(56, 189, 248, 0.25)',
                            }}
                        >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8' }}>
                                    Latest Release
                                </span>
                                <a
                                    href={latestRelease?.html_url || GITHUB_RELEASES_URL}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ fontSize: 11, color: '#64748b', textDecoration: 'none' }}
                                >
                                    GitHub Releases
                                </a>
                            </div>
                            <span
                                style={{
                                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                                    fontSize: 14,
                                    fontWeight: 700,
                                    color: remoteVersion ? '#38bdf8' : '#94a3b8',
                                    padding: '3px 8px',
                                    borderRadius: 6,
                                    background: 'rgba(56, 189, 248, 0.1)',
                                }}
                            >
                                {remoteVersion ? `v${remoteVersion}` : remoteVersionLoading ? 'Checking...' : 'Unavailable'}
                            </span>
                            {latestRelease?.mandatory && (
                                <span
                                    style={{
                                        fontSize: 10,
                                        fontWeight: 600,
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        background: 'rgba(245, 158, 11, 0.15)',
                                        color: '#fcd34d',
                                        border: '1px solid rgba(245, 158, 11, 0.35)',
                                    }}
                                >
                                    Mandatory
                                </span>
                            )}
                        </div>

                        {releasesList.length > 0 && (
                            <button
                                type="button"
                                className={`chip-button ${showReleasesPanel ? 'is-active' : ''}`}
                                onClick={() => setShowReleasesPanel((prev) => !prev)}
                                style={{ height: 38 }}
                            >
                                <i className="bi bi-tags"></i>
                                Releases ({releasesList.length})
                            </button>
                        )}

                        <button
                            type="button"
                            className="chip-button"
                            onClick={handleRefreshUpdateConfirm}
                            disabled={refreshingUpdate}
                            style={{ height: 38 }}
                        >
                            <i className="bi bi-arrow-clockwise"></i>
                            {refreshingUpdate ? 'Refreshing...' : 'Refresh'}
                        </button>
                    </div>
                </div>

                {showReleasesPanel && releasesList.length > 0 && (
                    <div
                        className="viewer-scroll"
                        style={{
                            maxHeight: 260,
                            overflow: 'auto',
                            padding: 12,
                            borderRadius: 12,
                            border: '1px solid rgba(56, 189, 248, 0.25)',
                            background: 'rgba(15, 23, 42, 0.9)',
                            display: 'grid',
                            gap: 8,
                        }}
                    >
                        {releasesList.map((rel, idx) => (
                            <div
                                key={rel.version}
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: 10,
                                    border: `1px solid ${rel.rollback_allowed === false ? 'rgba(239, 68, 68, 0.35)' : 'rgba(148, 163, 184, 0.16)'}`,
                                    background: 'rgba(2, 6, 23, 0.45)',
                                    display: 'grid',
                                    gap: 4,
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                        <span style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#f8fafc', fontSize: 13 }}>
                                            v{rel.version}
                                        </span>
                                        {idx === 0 && (
                                            <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: 'rgba(34, 197, 94, 0.15)', color: '#86efac', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                                                Latest
                                            </span>
                                        )}
                                        {rel.rollback_allowed === false && (
                                            <span style={{ fontSize: 11, padding: '1px 7px', borderRadius: 999, background: 'rgba(239, 68, 68, 0.15)', color: '#fca5a5', border: '1px solid rgba(239, 68, 68, 0.35)' }}>
                                                Not Supported (&lt; 1.3.0.0)
                                            </span>
                                        )}
                                    </div>
                                    <span style={{ fontSize: 11, color: '#94a3b8' }}>
                                        {rel.released_at ? new Date(rel.released_at).toLocaleString('id-ID') : '-'}
                                        {rel.size_bytes ? ` · ${(rel.size_bytes / (1024 * 1024)).toFixed(2)} MB` : ''}
                                    </span>
                                </div>
                                {rel.changelog && (
                                    <div style={{ fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-line', maxHeight: 72, overflow: 'auto' }}>
                                        {rel.changelog}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                        <button
                            type="button"
                            className={`chip-button ${updateStatusFilter === 'all' ? 'is-active' : ''}`}
                            onClick={() => setUpdateStatusFilter('all')}
                        >
                            All ({sortedData.length})
                        </button>
                        <button
                            type="button"
                            className={`chip-button ${updateStatusFilter === 'updated' ? 'is-active' : ''}`}
                            onClick={() => setUpdateStatusFilter('updated')}
                        >
                            Updated ({updatedCount})
                        </button>
                        <button
                            type="button"
                            className={`chip-button ${updateStatusFilter === 'needs_sync' ? 'is-active' : ''}`}
                            onClick={() => setUpdateStatusFilter('needs_sync')}
                        >
                            Needs sync ({needsSyncCount})
                        </button>
                        <button
                            type="button"
                            className={`chip-button ${updateStatusFilter === 'rolled_back' ? 'is-active' : ''}`}
                            onClick={() => setUpdateStatusFilter('rolled_back')}
                        >
                            Rolled back ({rolledBackCount})
                        </button>
                    </div>

                    <div style={{ position: 'relative', minWidth: 220, flex: '0 1 280px' }}>
                        <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Filter outlet or version..."
                            value={updateSearch}
                            onChange={(e) => setUpdateSearch(e.target.value)}
                            style={{
                                background: 'rgba(2, 6, 23, 0.5)',
                                borderColor: 'rgba(148, 163, 184, 0.2)',
                                color: '#f8fafc',
                                borderRadius: 10,
                                padding: '7px 12px',
                            }}
                        />
                    </div>
                </div>

                {remoteVersionLoading && !remoteVersion ? (
                    <div
                        className="alert text-info text-center rounded"
                        style={{
                            fontSize: 13,
                            padding: 14,
                            marginBottom: 0,
                            background: 'rgba(56, 189, 248, 0.08)',
                            borderColor: 'rgba(56, 189, 248, 0.22)',
                        }}
                    >
                        Mengambil versi terbaru dari GitHub Releases (gaspol-api)...
                    </div>
                ) : (
                    <>
                        {remoteVersionError && (
                            <div
                                className="alert text-warning text-center rounded"
                                style={{
                                    fontSize: 13,
                                    padding: 12,
                                    marginBottom: 0,
                                    background: 'rgba(245, 158, 11, 0.1)',
                                    borderColor: 'rgba(245, 158, 11, 0.28)',
                                    color: '#fcd34d',
                                }}
                            >
                                Gagal mengambil versi terbaru dari gaspol-api: {remoteVersionError}
                            </div>
                        )}
                        {filteredUpdateRows.length > 0 ? (
                            <div
                                className="viewer-scroll"
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                                    gap: 14,
                                    alignItems: 'stretch',
                                    width: '100%',
                                    maxHeight: '100%',
                                    overflow: 'auto',
                                    paddingRight: 4,
                                }}
                            >
                                {filteredUpdateRows.map((update) => (
                                    <UpdateConfirmCard key={update.outlet_id} update={update} remoteVersion={remoteVersion} />
                                ))}
                            </div>
                        ) : (
                            <div
                                className="alert text-info text-center rounded"
                                style={{
                                    fontSize: 13,
                                    padding: 14,
                                    marginBottom: 0,
                                    background: 'rgba(56, 189, 248, 0.08)',
                                    borderColor: 'rgba(56, 189, 248, 0.22)',
                                }}
                            >
                                Tidak ada data update yang sesuai filter.
                            </div>
                        )}
                    </>
                )}
            </div>
        );
    }

    const clearSearch = () => {
        setSearchTerm('');
        if (onSearchChange) onSearchChange('');
    };

    return (
        <section className="windows-log-viewer" aria-labelledby="windows-log-list-title">
            <div className="windows-log-viewer__header">
                <div className="windows-log-search" style={{ margin: 0, flex: '1 1 280px' }}>
                    <i className="bi bi-search" aria-hidden="true"></i>
                    <label className="visually-hidden" htmlFor="windows-log-search-input">Search logs</label>
                    <input
                        id="windows-log-search-input"
                        type="search"
                        placeholder="Search outlet, code, source, exception, or message…"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && <button type="button" onClick={clearSearch} aria-label="Clear search"><i className="bi bi-x-lg"></i></button>}
                </div>
                <div className="windows-summary-cards" aria-label="Log summary">
                    <div className="windows-summary-card"><span>Groups</span><strong>{filteredLogs.length}</strong></div>
                    <div className="windows-summary-card"><span>Loaded</span><strong>{windowsLogsData.length}</strong></div>
                </div>
            </div>
            <div ref={logContainerRef} className="windows-log-list" aria-live="polite">
                {error ? (
                    <div className="windows-state windows-state--error"><i className="bi bi-exclamation-triangle"></i><strong>Unable to load logs</strong><span>{error}</span></div>
                ) : loading ? (
                    <div className="windows-state"><span className="spinner-border spinner-border-sm" role="status"></span><strong>Loading Windows client logs</strong><span>Fetching the latest outlet events…</span></div>
                ) : filteredLogs.length > 0 ? (
                    <>
                        {filteredLogs.map((group, idx) => {
                            const rep = group.representative || {};
                            return <LogEntry key={`${group._groupKey || idx}`} timestamp={new Date(group.representativeTimestamp || rep.created_at).toLocaleString()} outlet_id={rep.outlet_id} outletName={rep.outlet_name} appVersion={rep.app_version} level={rep.log_level} message={rep.message} logCode={rep.log_code} exception={rep.exception} source={rep.source} additionalInfo={rep.additional_info} visibleFields={visibleFields} mergedCount={group.mergedCount || 1} mergedItems={group.mergedItems || [rep]} />;
                        })}
                        <div data-log-load-more className="windows-state" style={{ minHeight: 72 }}>
                            {loadMoreError ? (
                                <><span>{loadMoreError}</span><button type="button" className="windows-secondary-button" onClick={onRetryLoadMore}>Retry</button></>
                            ) : loadingMore ? (
                                <><span className="spinner-border spinner-border-sm" role="status"></span><span>Loading more logs…</span></>
                            ) : hasMore ? (
                                <span>Scroll to load more logs</span>
                            ) : paginationSupported ? (
                                <span>No more logs in this time range.</span>
                            ) : (
                                <><strong>Pagination is not available on the server.</strong><span>{windowsLogsData.length} logs were returned. Deploy the updated API to load additional pages.</span></>
                            )}
                        </div>
                    </>
                ) : (
                    <>
                        <div className="windows-state windows-state--empty"><i className="bi bi-search"></i><strong>No logs found</strong><span>{searchTerm ? 'Try a different search term or clear the filter.' : 'No Windows client logs are available for this stream.'}</span>{searchTerm && <button type="button" className="windows-secondary-button" onClick={clearSearch}>Clear search</button>}</div>
                        {hasMore && <div data-log-load-more className="windows-state" style={{ minHeight: 72 }}><span>Scroll to load more logs</span></div>}
                    </>
                )}
            </div>
        </section>
    );
};

export default LogWindowsViewer;
