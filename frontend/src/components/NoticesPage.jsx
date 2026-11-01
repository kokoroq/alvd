import React, { useEffect, useState } from 'react'
import { GetLicense, GetThirdPartyNotices } from '../../wailsjs/go/main/App'
import { useI18n } from '../i18n'
import MarkdownView from './MarkdownView'

// Shared loading / error / empty handling for one document.
function DocBody({ state, t, errorKey, render }) {
    if (state.status === 'loading') {
        return (
            <div className="text-muted">
                <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                {t('notices.loading')}
            </div>
        )
    }
    if (state.status === 'error') return <div className="alert alert-danger mb-0">{t(errorKey)}</div>
    if (state.text.trim() === '') return <div className="text-muted">{t('notices.empty')}</div>
    return render(state.text)
}

// Full-screen overlay that shows this app's own LICENSE followed by THIRD_PARTY_NOTICES.md
// (both embedded in the binary by the Go side).
// It is rendered on top of the current page instead of replacing it, so no form input is lost.
export default function NoticesPage({ onClose }) {
    const { t } = useI18n()
    const [license, setLicense] = useState({ status: 'loading', text: '' })
    const [notices, setNotices] = useState({ status: 'loading', text: '' })

    // The two documents are loaded independently so that a failure of one does not hide the other.
    useEffect(() => {
        let cancelled = false
        const load = (fetcher, setter) =>
            Promise.resolve()
                .then(() => fetcher())
                .then((text) => {
                    if (!cancelled) setter({ status: 'ready', text: text || '' })
                })
                .catch(() => {
                    if (!cancelled) setter({ status: 'error', text: '' })
                })
        load(GetLicense, setLicense)
        load(GetThirdPartyNotices, setNotices)
        return () => {
            cancelled = true
        }
    }, [])

    // Esc closes the screen
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    return (
        <div
            className="position-absolute top-0 bottom-0 start-0 end-0 bg-body d-flex flex-column"
            style={{ zIndex: 1040 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="notices-title"
        >
            <div className="d-flex align-items-center border-bottom px-4 py-2 bg-body-tertiary">
                <h2 id="notices-title" className="h5 mb-0">
                    <i className="bi bi-file-earmark-text me-2"></i>
                    {t('notices.title')}
                </h2>
                <button type="button" className="btn btn-outline-secondary btn-sm ms-auto" onClick={onClose}>
                    <i className="bi bi-x-lg me-1"></i>
                    {t('notices.close')}
                </button>
            </div>

            <div className="flex-grow-1 overflow-auto">
                <div className="container py-4" style={{ maxWidth: 900 }}>
                    <section className="mb-5" aria-labelledby="notices-app-license">
                        <h3 id="notices-app-license" className="h4 border-bottom pb-2 mb-3">
                            {t('notices.appSection')}
                        </h3>
                        <DocBody
                            state={license}
                            t={t}
                            errorKey="notices.appLoadError"
                            render={(text) => (
                                // LICENSE is plain text: keep its line breaks and wrap long lines.
                                <pre
                                    className="mb-0"
                                    style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit' }}
                                >
                                    {text.replace(/\r\n?/g, '\n').trim()}
                                </pre>
                            )}
                        />
                    </section>

                    <section aria-labelledby="notices-third-party">
                        <h3 id="notices-third-party" className="h4 border-bottom pb-2 mb-3">
                            {t('notices.thirdPartySection')}
                        </h3>
                        <DocBody
                            state={notices}
                            t={t}
                            errorKey="notices.thirdPartyLoadError"
                            render={(text) => <MarkdownView source={text} />}
                        />
                    </section>
                </div>
            </div>
        </div>
    )
}
