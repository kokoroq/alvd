// Turns a result of the backend (ToFrontend / JSONFileResult) into the text shown on the screen.
// The backend returns message codes only; the texts live in locales/*.js.

// Results that are not errors (the user closed a dialog)
const NEUTRAL_CODES = new Set(['msg.json.saveCancelled', 'msg.json.loadCancelled'])

export function formatResult(t, result) {
    const lines = [t(result.code, result.params)]
    if (result.noticeCode) lines.push(t(result.noticeCode, result.noticeParams))
    if (result.log) {
        lines.push(`${t('common.logFile')}${result.log}`)
    } else if (result.detail) {
        // no log file could be written: show the (masked) reason instead
        lines.push(result.detail)
    }
    return lines.join('\n')
}

// { type: 'success' | 'danger' | 'info', text } for an alert box
export function toMessage(t, result) {
    let type = result.success ? 'success' : 'danger'
    if (NEUTRAL_CODES.has(result.code)) type = 'info'
    return { type, text: formatResult(t, result) }
}
