import React, { useState, useEffect } from 'react'
import { SaveCredential, TestConnection, OpenURL } from '../../wailsjs/go/main/App'
import { Environment } from '../../wailsjs/runtime/runtime'
import { useI18n } from '../i18n'
import { toMessage } from '../lib/result'
import { DEPLOY_MODES } from '../lib/constants'
import StatusMessage from './common/StatusMessage'
import AutoDeployWarningDialog from './AutoDeployWarningDialog'

const initialForm = {
    host: '',
    port: '5985',
    username: '',
    password: '',
    useSSL: false,
    isLocal: false, // true: build on Hyper-V of this PC (no WinRM)
}

// Deploy methods that can be selected (the texts: conn.mode.<mode>, conn.mode.<mode>.desc)
const DEPLOY_MODE_OPTIONS = [DEPLOY_MODES.RECOMMENDED, DEPLOY_MODES.AUTO]

export default function ConnectionPage({ onSaved }) {
    const { t, lang } = useI18n()
    const [form, setForm] = useState(initialForm)
    const [message, setMessage] = useState(null) // { type: 'success'|'danger', text: string }
    const [busy, setBusy] = useState(false)
    const [deployMode, setDeployMode] = useState(DEPLOY_MODES.RECOMMENDED)
    // The notice of the auto deploy (OVL-02) is shown before going on
    const [showAutoWarning, setShowAutoWarning] = useState(false)
    // Local host mode needs Windows (Hyper-V). Disable the option on other OSes.
    const [localSupported, setLocalSupported] = useState(true)

    useEffect(() => {
        Environment()
            .then((env) => setLocalSupported(env.platform === 'windows'))
            .catch(() => setLocalSupported(true))
    }, [])

    // Messages were rendered in the previous language; drop them when the language changes
    useEffect(() => {
        setMessage(null)
    }, [lang])

    const handleModeChange = (isLocal) => {
        setMessage(null)
        setForm((prev) => ({ ...prev, isLocal }))
    }

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target
        setForm((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }))
    }

    const proceed = async () => {
        setBusy(true)
        setMessage(null)
        try {
            const result = await SaveCredential(form)
            setMessage(toMessage(t, result))
            if (result.success) onSaved && onSaved(form.host, form.isLocal, deployMode)
        } catch (err) {
            setMessage({ type: 'danger', text: String(err) })
        } finally {
            setBusy(false)
        }
    }

    const handleSave = (e) => {
        e.preventDefault()
        // The auto deploy is not supported: the user has to confirm the notice first
        if (deployMode === DEPLOY_MODES.AUTO) {
            setShowAutoWarning(true)
            return
        }
        proceed()
    }

    const handleWarningProceed = () => {
        setShowAutoWarning(false)
        proceed()
    }

    const handleTest = async () => {
        setBusy(true)
        setMessage(null)
        try {
            // Save input data and test connection
            const saveResult = await SaveCredential(form)
            if (!saveResult.success) {
                setMessage(toMessage(t, saveResult))
                return
            }
            setMessage(toMessage(t, await TestConnection()))
        } catch (err) {
            setMessage({ type: 'danger', text: String(err) })
        } finally {
            setBusy(false)
        }
    }

    const handleLinkClick = (e, url) => {
        e.preventDefault()
        OpenURL(url)
    }

    return (
        <div className="container py-4" style={{ maxWidth: 640 }}>
            <h4 className="mb-3">
                <i className="bi bi-pc-display me-2"></i>
                {t('conn.title')}
            </h4>
            <p className="text-muted">{t('conn.desc1')}</p>
            <p className="text-muted">{t('conn.desc2')}</p>
            <p className="text-muted">
                {t('conn.moreBefore')}
                <a href="#" onClick={(e) => handleLinkClick(e, t('conn.learnUrl'))}>
                    {t('conn.moreLink')}
                </a>
                {t('conn.moreAfter')}
            </p>

            <form onSubmit={handleSave}>
                <div className="card section-card mb-3">
                    <div className="card-body">
                        <label className="form-label d-block">{t('conn.deployMode')}</label>
                        <div
                            className="d-flex flex-column gap-2"
                            role="radiogroup"
                            aria-label={t('conn.deployModeAria')}
                        >
                            {DEPLOY_MODE_OPTIONS.map((mode) => (
                                <div key={mode} className="form-check">
                                    <input
                                        className="form-check-input"
                                        type="radio"
                                        name="deployMode"
                                        id={`deployMode-${mode}`}
                                        checked={deployMode === mode}
                                        onChange={() => setDeployMode(mode)}
                                    />
                                    <label className="form-check-label" htmlFor={`deployMode-${mode}`}>
                                        <strong>{t(`conn.mode.${mode}`)}</strong>
                                        <div className="small text-muted">{t(`conn.mode.${mode}.desc`)}</div>
                                    </label>
                                </div>
                            ))}
                        </div>
                        {deployMode === DEPLOY_MODES.AUTO && (
                            <div className="alert alert-warning mt-3 mb-0" role="alert">
                                <i className="bi bi-exclamation-triangle-fill me-2"></i>
                                {t('conn.mode.auto.warn')}
                            </div>
                        )}
                    </div>
                </div>

                <div className="card section-card mb-3">
                    <div className="card-body">
                        <div className="mb-3">
                            <label className="form-label d-block">{t('conn.target')}</label>
                            <div className="btn-group" role="group" aria-label={t('conn.targetAria')}>
                                <input
                                    type="radio"
                                    className="btn-check"
                                    name="hostMode"
                                    id="hostModeRemote"
                                    checked={!form.isLocal}
                                    onChange={() => handleModeChange(false)}
                                />
                                <label className="btn btn-outline-primary" htmlFor="hostModeRemote">
                                    <i className="bi bi-hdd-network me-1"></i>
                                    {t('conn.modeRemote')}
                                </label>
                                <input
                                    type="radio"
                                    className="btn-check"
                                    name="hostMode"
                                    id="hostModeLocal"
                                    checked={form.isLocal}
                                    onChange={() => handleModeChange(true)}
                                    disabled={!localSupported}
                                />
                                <label className="btn btn-outline-primary" htmlFor="hostModeLocal">
                                    <i className="bi bi-pc-display-horizontal me-1"></i>
                                    {t('conn.modeLocal')}
                                </label>
                            </div>
                            {!localSupported && <div className="form-text">{t('conn.localUnsupported')}</div>}
                        </div>

                        {form.isLocal ? (
                            <div className="alert alert-info mb-0" role="alert">
                                {t('conn.localInfo')}
                                <ul className="mb-0 mt-2 small">
                                    <li>
                                        {t('conn.localReq1a')}
                                        <strong>{t('conn.localReq1b')}</strong>
                                        {t('conn.localReq1c')}
                                    </li>
                                    <li>{t('conn.localReq2')}</li>
                                </ul>
                            </div>
                        ) : (
                            <>
                                <div className="mb-3">
                                    <label className="form-label">{t('conn.host')}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        name="host"
                                        placeholder={t('conn.hostPh')}
                                        value={form.host}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <div className="row">
                                    <div className="col-md-4 mb-3">
                                        <label className="form-label">{t('conn.port')}</label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            name="port"
                                            placeholder="5985"
                                            value={form.port}
                                            onChange={handleChange}
                                        />
                                    </div>
                                    <div className="col-md-8 mb-3 d-flex align-items-end">
                                        <div className="form-check">
                                            <input
                                                className="form-check-input"
                                                type="checkbox"
                                                id="useSSL"
                                                name="useSSL"
                                                checked={form.useSSL}
                                                onChange={handleChange}
                                            />
                                            <label className="form-check-label" htmlFor="useSSL">
                                                {t('conn.useSSL')}
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label">{t('conn.username')}</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        name="username"
                                        placeholder={t('conn.usernamePh')}
                                        value={form.username}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <div className="mb-1">
                                    <label className="form-label">{t('conn.password')}</label>
                                    <input
                                        type="password"
                                        className="form-control"
                                        name="password"
                                        value={form.password}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </>
                        )}
                    </div>
                </div>

                <StatusMessage message={message} />

                <div className="d-flex gap-2">
                    <button type="button" className="btn btn-outline-secondary" onClick={handleTest} disabled={busy}>
                        {t('conn.test')}
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                        {busy ? t('conn.busy') : t('conn.saveNext')}
                    </button>
                </div>
            </form>

            {showAutoWarning && (
                <AutoDeployWarningDialog onProceed={handleWarningProceed} onCancel={() => setShowAutoWarning(false)} />
            )}
        </div>
    )
}
