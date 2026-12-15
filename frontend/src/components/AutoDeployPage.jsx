import React, { useState, useEffect, useMemo } from 'react'
import { RunAutoDeploy } from '../../wailsjs/go/main/App'
import { EventsOn } from '../../wailsjs/runtime/runtime'
import { useDeployForm } from '../hooks/useDeployForm'
import { makeSections, buildInitialForm } from '../lib/formSections'
import { toVariables } from '../lib/variables'
import { PHASES, AUTO_STAGES, EVENT_AUTO_PROGRESS } from '../lib/constants'
import FormSections from './common/FormSections'
import StatusMessage from './common/StatusMessage'
import JsonFileButtons from './common/JsonFileButtons'
import SideMenu from './common/SideMenu'
import AutoDeployProgress from './AutoDeployProgress'

// Auto deploy (SCR-03): every parameter of the whole flow on ONE screen.
//   VM creation -> unattended OS installation (Autounattend.xml) -> S2D disks -> VM setup
const makeAutoSections = (t) => {
    const s = makeSections(t)
    return [s.vswitch, s.paths, s.profile, s.guestOS, s.network, s.ntp]
}

// Field keys do not depend on the language, so the initial values are built once
const INITIAL_FORM = buildInitialForm(makeAutoSections((key) => key))

const initialStages = () => Object.fromEntries(AUTO_STAGES.map((stage) => [stage, 'pending']))

export default function AutoDeployPage({ onBack }) {
    const f = useDeployForm(INITIAL_FORM)
    const { t, form, busy } = f
    const sections = useMemo(() => makeAutoSections(t), [t])
    const [stages, setStages] = useState(initialStages)
    const [started, setStarted] = useState(false)

    // Progress events of the backend while the auto deploy runs
    useEffect(() => {
        const off = EventsOn(EVENT_AUTO_PROGRESS, ({ stage, state }) => {
            setStages((prev) => ({ ...prev, [stage]: state }))
        })
        return () => {
            if (typeof off === 'function') off()
        }
    }, [])

    const handleStart = async () => {
        f.clearMessages()
        if (!f.validate(sections)) return

        setStages(initialStages())
        setStarted(true)
        await f.run(async () => {
            f.showResult(await RunAutoDeploy(toVariables(form, PHASES.AUTO), form.adminPassword))
        })
    }

    return (
        <div className="d-flex h-100">
            <SideMenu
                items={[{ key: 'auto', label: t('auto.title'), active: true }]}
                onBack={onBack}
                backDisabled={busy}
            />

            <div className="flex-grow-1 overflow-auto p-4">
                {/* Save / open alvd.json: at the top, so they can be reached without scrolling down */}
                <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                    <h5 className="mb-0">{t('auto.title')}</h5>
                    <div className="d-flex gap-2 flex-shrink-0">
                        <JsonFileButtons
                            onSave={() => f.saveJson(toVariables(form, PHASES.AUTO))}
                            onLoad={() => f.loadJson()}
                            disabled={busy}
                        />
                    </div>
                </div>

                <div className="alert alert-warning" role="alert">
                    <i className="bi bi-exclamation-triangle-fill me-2"></i>
                    {t('auto.banner')}
                </div>
                <p className="text-muted">{t('auto.desc')}</p>

                <FormSections
                    sections={sections}
                    form={form}
                    fieldErrors={f.fieldErrors}
                    onChange={f.handleChange}
                    disabled={busy}
                />

                {started && <AutoDeployProgress stages={stages} busy={busy} />}
                {busy && <p className="text-muted small">{t('auto.time')}</p>}

                <StatusMessage message={f.message} />

                <div className="d-flex justify-content-end">
                    <button type="button" className="btn btn-primary ms-3" onClick={handleStart} disabled={busy}>
                        {busy ? t('auto.running') : t('auto.start')}
                    </button>
                </div>
            </div>
        </div>
    )
}
