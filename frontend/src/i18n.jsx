import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'

// Every file of ./locales is a language: locales/<code>.js (default export = { key: text }).
// To add a language, add a locale file (copy ja.js and translate it). Nothing else has to change.
const modules = import.meta.glob('./locales/*.js', { eager: true, import: 'default' })
const MESSAGES = Object.fromEntries(
    Object.entries(modules).map(([path, messages]) => [path.match(/\/([^/]+)\.js$/)[1], messages])
)

// Language of the texts that a locale file does not have yet
const FALLBACK_LANGUAGE = 'ja'
// Language used when neither the saved choice nor the browser language matches a locale file
const DEFAULT_LANGUAGE = 'en'
const STORAGE_KEY = 'alvd.lang'

// { code, label }: the label is the name of the language written in the language itself (key 'lang.label')
export const LANGUAGES = Object.entries(MESSAGES)
    .map(([code, messages]) => ({ code, label: messages['lang.label'] ?? code }))
    .sort((a, b) =>
        a.code === FALLBACK_LANGUAGE ? -1 : b.code === FALLBACK_LANGUAGE ? 1 : a.code.localeCompare(b.code)
    )

// Saved choice -> browser language -> default language
const detectInitialLanguage = () => {
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY)
        if (saved && MESSAGES[saved]) return saved
    } catch (e) {
        // storage may be unavailable; ignore
    }
    const nav = ((typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase()
    const match = Object.keys(MESSAGES).find((code) => nav === code || nav.startsWith(`${code}-`))
    return match ?? DEFAULT_LANGUAGE
}

// Replaces {name} placeholders
const format = (text, params) =>
    params ? text.replace(/\{(\w+)\}/g, (_, name) => (params[name] !== undefined ? params[name] : `{${name}}`)) : text

const I18nContext = createContext({ lang: FALLBACK_LANGUAGE, setLang: () => {}, t: (k) => k })

export function I18nProvider({ children }) {
    const [lang, setLangState] = useState(detectInitialLanguage)

    // Keep <html lang> and local storage in sync
    useEffect(() => {
        document.documentElement.lang = lang
        try {
            window.localStorage.setItem(STORAGE_KEY, lang)
        } catch (e) {
            // ignore
        }
    }, [lang])

    const setLang = useCallback((code) => {
        if (MESSAGES[code]) setLangState(code)
    }, [])

    // t(key, params): the text of the selected language (then the fallback language, then the key)
    const t = useCallback(
        (key, params) => format(MESSAGES[lang][key] ?? MESSAGES[FALLBACK_LANGUAGE]?.[key] ?? key, params),
        [lang]
    )

    const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = () => useContext(I18nContext)
