import React from 'react'
import { useI18n } from '../i18n'
import { AUTO_STAGES } from '../lib/constants'

const STATE_ICON = {
    pending: 'bi-circle text-muted',
    running: 'bi-arrow-repeat text-primary',
    done: 'bi-check-circle-fill text-success',
    failed: 'bi-x-circle-fill text-danger',
}

// The stages of the auto deploy and their state: { [stage]: 'pending'|'running'|'done'|'failed' }
export default function AutoDeployProgress({ stages, busy }) {
    const { t } = useI18n()
    return (
        <div className="card section-card mb-3">
            <div className="card-body">
                <h6 className="text-muted mb-3">
                    {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
                    {t('auto.progress')}
                </h6>
                <ol className="list-unstyled mb-0">
                    {AUTO_STAGES.map((stage) => (
                        <li key={stage} className="d-flex align-items-center mb-2">
                            <i className={`bi ${STATE_ICON[stages[stage]]} me-2`} aria-hidden="true"></i>
                            <span className="flex-grow-1">{t(`auto.stage.${stage}`)}</span>
                            <span className="small text-muted">{t(`auto.state.${stages[stage]}`)}</span>
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    )
}
