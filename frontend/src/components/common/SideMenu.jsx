import React from 'react'
import { useI18n } from '../../i18n'

// The left menu of the deploy screens: the given items and the "back to the connection" link.
// items: [{ key, label, active, onClick? }] (an item without onClick is only a label)
export default function SideMenu({ items, onBack, backDisabled = false }) {
    const { t } = useI18n()
    return (
        <div className="border-end bg-light p-3" style={{ width: '220px', flexShrink: 0 }}>
            <p className="text-muted small mb-3">
                <i className="bi bi-menu-button-wide me-2"></i>
                {t('main.menu')}
            </p>
            <div className="d-flex flex-column gap-2">
                {items.map((item) => (
                    <button
                        key={item.key}
                        type="button"
                        className={`btn text-start ${item.active ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={item.onClick}
                        disabled={!item.onClick}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {onBack && (
                <button type="button" className="btn btn-link mt-4 px-0" onClick={onBack} disabled={backDisabled}>
                    <i className="bi bi-box-arrow-in-left me-2"></i>
                    {t('main.back')}
                </button>
            )}
        </div>
    )
}
