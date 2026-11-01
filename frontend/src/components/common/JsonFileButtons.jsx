import React from 'react'
import { useI18n } from '../../i18n'

// "Save as" / "Open file" buttons for alvd.json (shared by the deploy screens).
export default function JsonFileButtons({ onSave, onLoad, disabled }) {
    const { t } = useI18n()
    return (
        <>
            <button type="button" className="btn btn-outline-secondary" onClick={onSave} disabled={disabled}>
                <i className="bi bi-folder2-open me-2"></i>
                {t('main.saveAs')}
            </button>
            <button type="button" className="btn btn-outline-secondary" onClick={onLoad} disabled={disabled}>
                <i className="bi bi-folder-symlink me-2"></i>
                {t('main.open')}
            </button>
        </>
    )
}
