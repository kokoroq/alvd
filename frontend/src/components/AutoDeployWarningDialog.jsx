import React, { useState, useEffect } from 'react'
import { useI18n } from '../i18n'

// OVL-02: shown before the auto deploy is used. The auto deploy is not described on Microsoft Learn
// and is not supported, so the user has to confirm that before going on.
export default function AutoDeployWarningDialog({ onProceed, onCancel }) {
    const { t } = useI18n()
    const [understood, setUnderstood] = useState(false)

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onCancel()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [onCancel])

    return (
        <>
            <div
                className="modal d-block"
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="auto-warning-title"
            >
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title text-danger" id="auto-warning-title">
                                <i className="bi bi-exclamation-triangle-fill me-2"></i>
                                {t('autoWarn.title')}
                            </h5>
                        </div>
                        <div className="modal-body">
                            <p>{t('autoWarn.lead')}</p>
                            <ul>
                                <li>{t('autoWarn.item1')}</li>
                                <li>{t('autoWarn.item2')}</li>
                                <li>{t('autoWarn.item3')}</li>
                            </ul>
                            <div className="form-check mt-3">
                                <input
                                    id="auto-warning-confirm"
                                    type="checkbox"
                                    className="form-check-input"
                                    checked={understood}
                                    onChange={(e) => setUnderstood(e.target.checked)}
                                />
                                <label className="form-check-label fw-bold" htmlFor="auto-warning-confirm">
                                    {t('autoWarn.confirm')}
                                </label>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>
                                {t('common.cancel')}
                            </button>
                            <button type="button" className="btn btn-danger" onClick={onProceed} disabled={!understood}>
                                {t('autoWarn.proceed')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop show"></div>
        </>
    )
}
