import React, { useState, useEffect, useCallback, useRef } from 'react'
import { ListHostNetwork } from '../../../wailsjs/go/main/App'
import { useI18n } from '../../i18n'
import { formatResult } from '../../lib/result'

// A dialog that picks an existing virtual switch or a physical network adapter of the Hyper-V host.
// The choices are read from the host when the dialog opens ("reload" reads them again).
//
//   kind     'switch' | 'adapter'
//   current  the value of the field (it is highlighted when it is in the list)
//   onSelect(name) / onCancel()
export default function HostItemPicker({ kind, current, title, onSelect, onCancel }) {
    const { t } = useI18n()
    const isSwitch = kind === 'switch'
    const [items, setItems] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [selected, setSelected] = useState(current || '')
    const requestNo = useRef(0)

    const load = useCallback(async () => {
        const no = ++requestNo.current
        setLoading(true)
        setError('')
        try {
            const result = await ListHostNetwork()
            if (no !== requestNo.current) return
            if (!result.success) {
                setError(formatResult(t, result))
                return
            }
            setItems(isSwitch ? result.network.switches || [] : result.network.adapters || [])
        } catch (err) {
            if (no === requestNo.current) setError(String(err))
        } finally {
            if (no === requestNo.current) setLoading(false)
        }
    }, [t, isSwitch])

    useEffect(() => {
        load()
    }, [load])

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onCancel()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [onCancel])

    const isFree = (item) => isSwitch || !item.usedBy
    const confirm = (name = selected) => {
        const item = (items || []).find((i) => i.name === name)
        if (item && isFree(item)) onSelect(name)
    }
    const selectedItem = (items || []).find((i) => i.name === selected)
    const canSelect = !loading && !!selectedItem && isFree(selectedItem)

    return (
        <>
            <div
                className="modal d-block"
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="host-picker-title"
            >
                <div className="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title" id="host-picker-title">
                                <i className={`bi ${isSwitch ? 'bi-router' : 'bi-ethernet'} me-2`}></i>
                                {title}
                            </h5>
                        </div>

                        <div className="modal-body">
                            {error && (
                                <div
                                    className="alert alert-danger py-2 small"
                                    role="alert"
                                    style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                                >
                                    {error}
                                </div>
                            )}
                            {!isSwitch && items && items.length > 0 && (
                                <p className="small text-muted mb-2">{t('hostpick.adapterNote')}</p>
                            )}

                            <div
                                className="border rounded position-relative"
                                style={{ minHeight: 120, maxHeight: 320, overflowY: 'auto' }}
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
                                {items && items.length === 0 && !loading && (
                                    <p className="text-muted small p-3 mb-0">
                                        {t(isSwitch ? 'hostpick.emptySwitch' : 'hostpick.emptyAdapter')}
                                    </p>
                                )}
                                <ul className="list-group list-group-flush" role="listbox" aria-label={title}>
                                    {(items || []).map((item) => {
                                        const free = isFree(item)
                                        const active = item.name === selected
                                        return (
                                            <li
                                                key={item.name}
                                                role="option"
                                                aria-selected={active}
                                                aria-disabled={!free}
                                                className={`list-group-item py-2 ${free ? 'list-group-item-action' : 'text-muted'} ${
                                                    active && free ? 'active' : ''
                                                }`}
                                                style={{ cursor: free ? 'pointer' : 'not-allowed' }}
                                                onClick={() => free && setSelected(item.name)}
                                                onDoubleClick={() => free && confirm(item.name)}
                                            >
                                                <div className="d-flex align-items-center gap-2">
                                                    <span className="fw-semibold text-break">{item.name}</span>
                                                    {isSwitch ? (
                                                        <span className="badge text-bg-secondary">{item.type}</span>
                                                    ) : (
                                                        <span
                                                            className={`badge ${item.status === 'Up' ? 'text-bg-success' : 'text-bg-secondary'}`}
                                                        >
                                                            {item.status}
                                                        </span>
                                                    )}
                                                    {!isSwitch && item.linkSpeed && (
                                                        <span className="small opacity-75">{item.linkSpeed}</span>
                                                    )}
                                                </div>
                                                <div className="small opacity-75 text-break">
                                                    {isSwitch
                                                        ? item.adapter
                                                            ? `${t('hostpick.uses')}: ${item.adapter}`
                                                            : ''
                                                        : item.description}
                                                </div>
                                                {!free && (
                                                    <div className="small text-danger">
                                                        {t('hostpick.inUse', { name: item.usedBy })}
                                                    </div>
                                                )}
                                            </li>
                                        )
                                    })}
                                </ul>
                            </div>
                            <div className="small mt-2 text-break">
                                <span className="text-muted">{t('browse.chosen')}</span>
                                {selectedItem ? selectedItem.name : ''}
                            </div>
                        </div>

                        <div className="modal-footer">
                            <button
                                type="button"
                                className="btn btn-outline-secondary me-auto"
                                onClick={load}
                                disabled={loading}
                            >
                                <i className="bi bi-arrow-clockwise me-1" aria-hidden="true"></i>
                                {t('browse.refresh')}
                            </button>
                            <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>
                                {t('common.cancel')}
                            </button>
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => confirm()}
                                disabled={!canSelect}
                            >
                                {t('browse.selectFile')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop show"></div>
        </>
    )
}
