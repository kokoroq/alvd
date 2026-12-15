import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { BrowseRemote } from '../../../wailsjs/go/main/App'
import { useI18n } from '../../i18n'
import { formatResult } from '../../lib/result'
import { splitPath, formatSize, hasExtension } from '../../lib/pathUtil'

// A dialog that picks a folder or a file on the Hyper-V host with the mouse.
// The backend (BrowseRemote) lists one folder at a time; the folders already visited are kept,
// so going back up is instant ("refresh" asks the host again).
//
//   kind        'folder' | 'file'
//   extensions  file kind: only these extensions are listed (unless "show all files" is on)
//   initialPath where to start (the value of the field; it may be empty or not exist)
//   onSelect(path) / onCancel()
export default function PathPicker({ kind, extensions, initialPath, title, onSelect, onCancel }) {
    const { t } = useI18n()
    const isFile = kind === 'file'
    const [listing, setListing] = useState(null) // { path, parent, entries, notFound, truncated }
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [address, setAddress] = useState(initialPath || '')
    const [selectedFile, setSelectedFile] = useState('')
    const [showAll, setShowAll] = useState(false)
    const cache = useRef(new Map())
    const requestNo = useRef(0)

    const load = useCallback(
        async (path, { force = false } = {}) => {
            const key = path || ''
            const no = ++requestNo.current
            const cached = !force && cache.current.get(key)
            if (cached) {
                setError('')
                setListing({ ...cached, notFound: false })
                setAddress(cached.path)
                setSelectedFile('')
                setLoading(false)
                return
            }
            setLoading(true)
            setError('')
            try {
                const result = await BrowseRemote(key)
                if (no !== requestNo.current) return // a newer request replaced this one
                if (!result.success) {
                    setError(formatResult(t, result))
                    return
                }
                const next = { ...result.listing, entries: result.listing.entries || [] }
                // the requested folder does not exist: do not store the fallback under that key
                cache.current.set(next.path, { ...next, notFound: false })
                setListing(next)
                setAddress(next.path)
                setSelectedFile(next.selected || '')
            } catch (err) {
                if (no === requestNo.current) setError(String(err))
            } finally {
                if (no === requestNo.current) setLoading(false)
            }
        },
        [t]
    )

    // start at the current value of the field
    useEffect(() => {
        load(initialPath || '')
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onCancel()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [onCancel])

    const atDrives = !listing || listing.path === ''
    const crumbs = useMemo(() => splitPath(listing?.path), [listing])
    const entries = useMemo(
        () => (listing?.entries || []).filter((e) => e.isDir || !isFile || showAll || hasExtension(e.name, extensions)),
        [listing, isFile, showAll, extensions]
    )

    const canSelect = isFile ? selectedFile !== '' : !atDrives && !!listing
    const chosen = isFile ? selectedFile : listing?.path || ''
    const confirm = (path = chosen) => {
        if (path) onSelect(path)
    }

    const goAddress = (e) => {
        e.preventDefault()
        load(address)
    }

    return (
        <>
            <div
                className="modal d-block"
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="path-picker-title"
            >
                <div className="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title" id="path-picker-title">
                                <i className={`bi ${isFile ? 'bi-file-earmark' : 'bi-folder2-open'} me-2`}></i>
                                {title}
                            </h5>
                        </div>

                        <div className="modal-body">
                            <form className="input-group input-group-sm mb-2" onSubmit={goAddress}>
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    title={t('browse.up')}
                                    aria-label={t('browse.up')}
                                    onClick={() => load(listing?.parent || '')}
                                    disabled={loading || atDrives}
                                >
                                    <i className="bi bi-arrow-up"></i>
                                </button>
                                <input
                                    type="text"
                                    className="form-control"
                                    style={{ fontFamily: 'Consolas, monospace' }}
                                    aria-label={t('browse.address')}
                                    placeholder={t('browse.addressPh')}
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                    autoComplete="off"
                                />
                                <button type="submit" className="btn btn-outline-secondary" disabled={loading}>
                                    {t('browse.go')}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    title={t('browse.refresh')}
                                    aria-label={t('browse.refresh')}
                                    onClick={() => load(listing?.path || '', { force: true })}
                                    disabled={loading}
                                >
                                    <i className="bi bi-arrow-clockwise"></i>
                                </button>
                            </form>

                            <nav
                                className="small mb-2 d-flex flex-wrap align-items-center"
                                aria-label={t('browse.breadcrumb')}
                            >
                                <button
                                    type="button"
                                    className="btn btn-link btn-sm p-0 text-decoration-none"
                                    onClick={() => load('')}
                                    disabled={loading}
                                >
                                    <i className="bi bi-pc-display me-1" aria-hidden="true"></i>
                                    {t('browse.drives')}
                                </button>
                                {crumbs.map((c) => (
                                    <React.Fragment key={c.path}>
                                        <i className="bi bi-chevron-right mx-1 text-muted" aria-hidden="true"></i>
                                        <button
                                            type="button"
                                            className="btn btn-link btn-sm p-0 text-decoration-none"
                                            onClick={() => load(c.path)}
                                            disabled={loading}
                                        >
                                            {c.name}
                                        </button>
                                    </React.Fragment>
                                ))}
                            </nav>

                            {error && (
                                <div
                                    className="alert alert-danger py-2 small"
                                    role="alert"
                                    style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                                >
                                    {error}
                                </div>
                            )}
                            {!error && listing?.notFound && (
                                <div className="alert alert-info py-2 small" role="status">
                                    {t('browse.notFound')}
                                </div>
                            )}
                            {!error && listing?.truncated && (
                                <div className="alert alert-warning py-2 small" role="status">
                                    {t('browse.truncated', { count: listing.entries.length })}
                                </div>
                            )}

                            <div
                                className="border rounded position-relative"
                                style={{ height: 320, overflowY: 'auto' }}
                                aria-busy={loading}
                            >
                                {loading && (
                                    <div
                                        className="position-absolute top-0 bottom-0 start-0 end-0 d-flex align-items-center justify-content-center bg-white bg-opacity-75"
                                        style={{ zIndex: 1 }}
                                        role="status"
                                    >
                                        <span
                                            className="spinner-border spinner-border-sm me-2"
                                            aria-hidden="true"
                                        ></span>
                                        {t('browse.loading')}
                                    </div>
                                )}
                                {listing && entries.length === 0 && !loading && (
                                    <p className="text-muted small p-3 mb-0">{t('browse.empty')}</p>
                                )}
                                <ul className="list-group list-group-flush" role="listbox" aria-label={title}>
                                    {entries.map((e) => {
                                        const selected = !e.isDir && e.path === selectedFile
                                        return (
                                            <li
                                                key={e.path}
                                                role="option"
                                                aria-selected={selected}
                                                className={`list-group-item list-group-item-action py-1 d-flex align-items-center gap-2 ${
                                                    selected ? 'active' : ''
                                                }`}
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => (e.isDir ? load(e.path) : setSelectedFile(e.path))}
                                                onDoubleClick={() => !e.isDir && isFile && confirm(e.path)}
                                            >
                                                <i
                                                    className={`bi ${
                                                        atDrives
                                                            ? 'bi-hdd'
                                                            : e.isDir
                                                              ? 'bi-folder-fill'
                                                              : 'bi-file-earmark'
                                                    } ${e.isDir && !selected ? 'text-warning' : ''}`}
                                                    aria-hidden="true"
                                                ></i>
                                                <span className="flex-grow-1 text-truncate" title={e.path}>
                                                    {e.name}
                                                    {e.label && (
                                                        <span className="ms-2 small opacity-75">{e.label}</span>
                                                    )}
                                                </span>
                                                {!e.isDir && (
                                                    <span className="small opacity-75 text-nowrap">
                                                        {formatSize(e.size)}
                                                    </span>
                                                )}
                                                {e.modified && (
                                                    <span className="small opacity-75 text-nowrap">{e.modified}</span>
                                                )}
                                            </li>
                                        )
                                    })}
                                </ul>
                            </div>

                            {isFile && (
                                <div className="form-check mt-2">
                                    <input
                                        id="path-picker-showall"
                                        type="checkbox"
                                        className="form-check-input"
                                        checked={showAll}
                                        onChange={(e) => setShowAll(e.target.checked)}
                                    />
                                    <label className="form-check-label small" htmlFor="path-picker-showall">
                                        {t('browse.showAll')}
                                        {extensions?.length > 0 && ` (${extensions.join(', ')})`}
                                    </label>
                                </div>
                            )}

                            <div className="small mt-2 text-break" style={{ fontFamily: 'Consolas, monospace' }}>
                                <span className="text-muted" style={{ fontFamily: 'inherit' }}>
                                    {t('browse.chosen')}
                                </span>
                                {chosen}
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>
                                {t('common.cancel')}
                            </button>
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => confirm()}
                                disabled={!canSelect || loading}
                            >
                                {isFile ? t('browse.selectFile') : t('browse.selectFolder')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop show"></div>
        </>
    )
}
