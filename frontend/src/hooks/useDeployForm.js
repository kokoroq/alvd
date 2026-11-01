import { useState, useEffect, useCallback } from 'react'
import { SaveJSONFile, LoadJSONFile } from '../../wailsjs/go/main/App'
import { useI18n } from '../i18n'
import { toMessage } from '../lib/result'
import { validateSections } from '../lib/formSections'
import { pickVariables } from '../lib/variables'

// State and actions shared by the deploy screens (recommended deploy and auto deploy):
// the form values, field errors, the message box, the busy flag and saving / loading alvd.json.
export function useDeployForm(initialForm) {
    const { t, lang } = useI18n()
    const [form, setForm] = useState(() => ({ ...initialForm }))
    const [message, setMessage] = useState(null) // { type: 'success'|'danger'|'info', text: string }
    const [fieldErrors, setFieldErrors] = useState({}) // { [fieldKey]: string }
    const [busy, setBusy] = useState(false)

    // Messages / field errors were rendered in the previous language; clear them on change
    useEffect(() => {
        setMessage(null)
        setFieldErrors({})
    }, [lang])

    const handleChange = useCallback((e) => {
        const { name, value, type, checked } = e.target
        setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
        // Clear the error for this field as soon as the user edits it
        setFieldErrors((prev) => {
            if (!prev[name]) return prev
            const next = { ...prev }
            delete next[name]
            return next
        })
    }, [])

    const clearMessages = useCallback(() => {
        setMessage(null)
        setFieldErrors({})
    }, [])

    const showError = useCallback((text) => setMessage({ type: 'danger', text }), [])
    const showResult = useCallback((result) => setMessage(toMessage(t, result)), [t])

    // Validates the sections. On errors they are shown and false is returned.
    // `extraErrors` are errors of fields that are checked in addition (and `errorText` replaces the
    // default summary message).
    const validate = useCallback(
        (sections, extraErrors = {}, errorText) => {
            const errors = { ...validateSections(sections, form), ...extraErrors }
            setFieldErrors(errors)
            if (Object.keys(errors).length > 0) {
                setMessage({ type: 'danger', text: errorText ?? t('main.errFields') })
                return false
            }
            return true
        },
        [form, t]
    )

    // Runs an async action with the busy flag; an unexpected exception is shown in the message box.
    const run = useCallback(async (action) => {
        setBusy(true)
        setMessage(null)
        try {
            await action()
        } catch (err) {
            setMessage({ type: 'danger', text: String(err) })
        } finally {
            setBusy(false)
        }
    }, [])

    // Opens the "save as" dialog and writes `variables` (alvd.json)
    const saveJson = useCallback(
        (variables) =>
            run(async () => {
                showResult(await SaveJSONFile(variables, t('main.dialog.save')))
            }),
        [run, showResult, t]
    )

    // Opens the "open" dialog; `onLoaded(variables)` receives the alvd.json keys of the chosen file.
    // The file may have been saved by either deploy method.
    const loadJson = useCallback(
        (onLoaded) =>
            run(async () => {
                const result = await LoadJSONFile(t('main.dialog.open'))
                showResult(result)
                if (!result.success) return
                const loaded = pickVariables(result.jdata || {})
                setForm((prev) => ({ ...prev, ...loaded }))
                if (onLoaded) onLoaded(loaded)
            }),
        [run, showResult, t]
    )

    return {
        t,
        form,
        setForm,
        message,
        fieldErrors,
        busy,
        handleChange,
        clearMessages,
        showError,
        showResult,
        validate,
        run,
        saveJson,
        loadJson,
    }
}
