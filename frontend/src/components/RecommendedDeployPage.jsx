import React, { useState, useMemo } from 'react'
import { RunRemotePS, VMLogin, TestVMCredential } from '../../wailsjs/go/main/App'
import { useDeployForm } from '../hooks/useDeployForm'
import { makeSections, buildInitialForm, validateSections } from '../lib/formSections'
import { toVariables } from '../lib/variables'
import { PHASES } from '../lib/constants'
import FormSections from './common/FormSections'
import StatusMessage from './common/StatusMessage'
import JsonFileButtons from './common/JsonFileButtons'
import SideMenu from './common/SideMenu'

// Recommended deploy (SCR-02): Phase.1 creates the VM, Phase.2 does the initial setup.
// The OS is installed by hand between the two phases.
const makeTabs = (t) => {
    const s = makeSections(t)
    return [
        {
            key: 'phase1',
            label: t('tab1.label'),
            phase: PHASES.RECOMMENDED_1,
            title: t('tab1.title'),
            sections: [s.vswitch, s.paths, s.profile],
        },
        {
            key: 'phase2',
            label: t('tab2.label'),
            phase: PHASES.RECOMMENDED_2,
            title: t('tab2.title'),
            sections: [s.vmCredential, s.network, s.ntp],
        },
    ]
}

// Field keys do not depend on the language, so the initial values are built once
const INITIAL_FORM = buildInitialForm(makeTabs((key) => key).flatMap((tab) => tab.sections))

export default function RecommendedDeployPage({ onBack }) {
    const f = useDeployForm(INITIAL_FORM)
    const { t, form, busy } = f
    const tabs = useMemo(() => makeTabs(t), [t])
    const [activeTab, setActiveTab] = useState(0)
    const currentTab = tabs[activeTab]

    const handleTabClick = (index) => {
        f.clearMessages()
        setActiveTab(index)
    }

    const handleNext = async () => {
        f.clearMessages()
        if (!f.validate(currentTab.sections)) return

        await f.run(async () => {
            if (currentTab.phase === PHASES.RECOMMENDED_2) {
                const login = await VMLogin({ vmUsername: form.vmUsername, vmPassword: form.vmPassword })
                if (!login.success) {
                    f.showResult(login)
                    return
                }
            }

            const result = await RunRemotePS(toVariables(form, currentTab.phase))
            f.showResult(result)
            if (!result.success) return

            if (activeTab < tabs.length - 1) setActiveTab(activeTab + 1)
        })
    }

    const handleVMTest = async () => {
        f.clearMessages()
        // The fields of this tab, and the node name of the other tab (needed to find the VM)
        const nodeNameErrors = validateSections([makeSections(t).profile], form)
        const extra = nodeNameErrors.nodeName ? { nodeName: nodeNameErrors.nodeName } : {}
        if (!f.validate(currentTab.sections, extra, extra.nodeName ? t('main.errFieldsNode') : undefined)) return

        await f.run(async () => {
            // Register the VM credential in the backend before testing
            const login = await VMLogin({ vmUsername: form.vmUsername, vmPassword: form.vmPassword })
            if (!login.success) {
                f.showResult(login)
                return
            }
            f.showResult(await TestVMCredential(toVariables(form, PHASES.RECOMMENDED_2)))
        })
    }

    const handleJsonLoad = () =>
        f.loadJson((loaded) => {
            // Jump to the tab matching the loaded phase, if any (a file of the auto deploy has none)
            const index = tabs.findIndex((tab) => tab.phase === loaded.currentPhase)
            if (index !== -1) setActiveTab(index)
        })

    return (
        <div className="d-flex h-100">
            <SideMenu
                items={tabs.map((tab, index) => ({
                    key: tab.key,
                    label: tab.label,
                    active: activeTab === index,
                    onClick: () => handleTabClick(index),
                }))}
                onBack={onBack}
            />

            <div className="flex-grow-1 overflow-auto p-4">
                {/* Save / open alvd.json: at the top, so they can be reached without scrolling down */}
                <div className="d-flex justify-content-between align-items-start gap-3 mb-4">
                    <h5 className="mb-0">{currentTab.title}</h5>
                    <div className="d-flex gap-2 flex-shrink-0">
                        <JsonFileButtons
                            onSave={() => f.saveJson(toVariables(form, currentTab.phase))}
                            onLoad={handleJsonLoad}
                            disabled={busy}
                        />
                    </div>
                </div>

                <FormSections
                    sections={currentTab.sections}
                    form={form}
                    fieldErrors={f.fieldErrors}
                    onChange={f.handleChange}
                />

                <StatusMessage message={f.message} />

                <div className="d-flex justify-content-end">
                    <div className="d-flex gap-2">
                        {currentTab.phase === PHASES.RECOMMENDED_2 && (
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={handleVMTest}
                                disabled={busy}
                            >
                                <i className="bi bi-plug me-2"></i>
                                {t('main.vmTest')}
                            </button>
                        )}
                    </div>
                    <button type="button" className="btn btn-primary ms-3" onClick={handleNext} disabled={busy}>
                        {busy ? t('main.deploying') : activeTab < tabs.length - 1 ? t('main.start') : t('main.finish')}
                    </button>
                </div>
            </div>
        </div>
    )
}
