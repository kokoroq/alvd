import React, { useState, useEffect, useCallback } from 'react'
import ConnectionPage from './components/ConnectionPage'
import RecommendedDeployPage from './components/RecommendedDeployPage'
import AutoDeployPage from './components/AutoDeployPage'
import NoticesPage from './components/NoticesPage'
import { useI18n, LANGUAGES } from './i18n'
import { DEPLOY_MODES } from './lib/constants'
import { GetAppVersion } from '../wailsjs/go/main/App'

const PAGES = {
    // SCR-01
    CONNECTION: 'connection',
    // SCR-02: recommended deploy (Phase.1 / Phase.2)
    RECOMMENDED: 'recommended',
    // SCR-03: auto deploy
    AUTO: 'auto',
}

// The screen that follows the connection screen for each deploy method
const PAGE_OF_MODE = {
    [DEPLOY_MODES.RECOMMENDED]: PAGES.RECOMMENDED,
    [DEPLOY_MODES.AUTO]: PAGES.AUTO,
}

export default function App() {
    const { t, lang, setLang } = useI18n()
    const [currentPage, setCurrentPage] = useState(PAGES.CONNECTION)
    // Connection status: null (not connected) or { host, isLocal, deployMode }
    const [connection, setConnection] = useState(null)
    const isConnected = connection !== null
    // Third-party notices overlay (kept separate from `currentPage` so the underlying page stays mounted)
    const [showNotices, setShowNotices] = useState(false)
    const closeNotices = useCallback(() => setShowNotices(false), [])
    // App version comes from the backend (wails.json is the single source of truth)
    const [appVersion, setAppVersion] = useState('')
    useEffect(() => {
        GetAppVersion()
            .then(setAppVersion)
            .catch(() => {})
    }, [])

    // Label is computed here (not stored) so it follows the selected language
    const hostnameIp = !isConnected
        ? t('nav.notConnected')
        : connection.isLocal
          ? t('nav.localhost')
          : connection.host || t('nav.connected')

    const handleSaved = (host, isLocal, deployMode) => {
        setConnection({ host, isLocal: !!isLocal, deployMode })
        setCurrentPage(PAGE_OF_MODE[deployMode] ?? PAGES.RECOMMENDED)
    }
    const backToConnection = () => setCurrentPage(PAGES.CONNECTION)

    return (
        <div className="d-flex flex-column vh-100">
            {/* Top navi */}
            <nav className="navbar navbar-expand navbar-dark bg-primary px-3 app-navbar">
                <span className="navbar-brand mb-0 h1 fw-bold">
                    <i className="bi bi-clouds me-2 text-light"></i>
                    {t('app.title')}
                </span>

                <div className="ms-auto d-flex align-items-center gap-2">
                    {/* Language selector */}
                    <i className="bi bi-translate text-white" aria-hidden="true"></i>
                    <select
                        className="form-select form-select-sm w-auto me-3"
                        aria-label={t('common.language')}
                        title={t('common.language')}
                        value={lang}
                        onChange={(e) => setLang(e.target.value)}
                    >
                        {LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                                {l.label}
                            </option>
                        ))}
                    </select>

                    {/* Deploy method (after the connection has been set) */}
                    {isConnected && currentPage !== PAGES.CONNECTION && (
                        <span className="badge rounded-pill bg-light text-primary px-3 py-2 me-2">
                            {t(`nav.mode.${connection.deployMode}`)}
                        </span>
                    )}

                    <span className="text-white small">{t('nav.server')}</span>
                    <span
                        className={`badge rounded-pill px-3 py-2 d-flex align-items-center gap-2 ${
                            isConnected ? 'bg-success' : 'bg-secondary'
                        }`}
                        style={{ fontFamily: 'Consolas, monospace', fontSize: '0.9rem' }}
                    >
                        <i className={`bi ${isConnected ? 'bi-hdd-network-fill' : 'bi-hdd-network'}`}></i>
                        {hostnameIp}
                    </span>
                </div>
            </nav>

            {/* Main view */}
            <div className="flex-grow-1 position-relative overflow-hidden">
                <div className="position-absolute top-0 bottom-0 start-0 end-0 overflow-auto" inert={showNotices}>
                    {currentPage === PAGES.CONNECTION && <ConnectionPage onSaved={handleSaved} />}
                    {currentPage === PAGES.RECOMMENDED && <RecommendedDeployPage onBack={backToConnection} />}
                    {currentPage === PAGES.AUTO && <AutoDeployPage onBack={backToConnection} />}
                </div>

                {showNotices && <NoticesPage onClose={closeNotices} />}
            </div>

            {/* Footer */}
            <footer className="border-top text-muted small px-3 py-1 d-flex justify-content-between">
                <span>{t('app.copyright')}</span>
                <span className="d-flex align-items-center gap-3">
                    <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-muted text-decoration-none"
                        onClick={() => setShowNotices(true)}
                    >
                        <i className="bi bi-file-earmark-text me-1" aria-hidden="true"></i>
                        {t('notices.link')}
                    </button>
                    <span>{appVersion && `v${appVersion}`}</span>
                </span>
            </footer>
        </div>
    )
}
