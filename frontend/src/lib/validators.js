// Field validators. Each validator is built from the translate function `t` and receives
// (value, form). It returns an error message string, or null if valid.

export const required = (t) => (value) => {
    if (value === undefined || value === null || String(value).trim() === '') {
        return t('common.required')
    }
    return null
}

export const requiredSelect = (t) => (value) => {
    if (!value) return t('common.select')
    return null
}

export const positiveInteger = (t) => (value) => {
    const err = required(t)(value)
    if (err) return err
    if (!/^\d+$/.test(String(value).trim())) return t('common.digits')
    if (parseInt(value, 10) <= 0) return t('common.min1')
    return null
}

export const ipv4Address = (t) => (value) => {
    const err = required(t)(value)
    if (err) return err
    const parts = String(value).trim().split('.')
    const valid = parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255)
    if (!valid) return t('common.ipv4')
    return null
}

export const prefixLength = (t) => (value) => {
    const err = required(t)(value)
    if (err) return err
    if (!/^\d+$/.test(String(value).trim())) return t('common.digits')
    const n = parseInt(value, 10)
    if (n < 0 || n > 32) return t('common.prefix')
    return null
}

// Optional. Each entry (separated by comma / semicolon / whitespace) must be a host name or IPv4 address.
export const ntpServers = (t) => (value) => {
    const text = value === undefined || value === null ? '' : String(value)
    const entries = text.split(/[,;\s]+/).filter((v) => v !== '')
    const bad = entries.find((v) => !/^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/.test(v))
    if (bad) return t('common.ntp', { value: bad })
    return null
}

// Optional. A Windows time zone ID (same rule as ValidateTimeZone in internal/config/config.go).
// Whether the ID exists is checked by setup.ps1 inside the VM.
const TIME_ZONE_ID = /^[A-Za-z0-9]([A-Za-z0-9 .()+-]{0,62}[A-Za-z0-9)])?$/
export const timeZone = (t) => (value) => {
    const text = value === undefined || value === null ? '' : String(value).trim()
    if (text !== '' && !TIME_ZONE_ID.test(text)) return t('common.timeZone', { value: text })
    return null
}

// NetBIOS computer name: 1-15 letters / digits / hyphens, no leading / trailing hyphen, not digits only.
// (Same rule as ValidateComputerName in internal/config/config.go.)
export const computerName = (t) => (value) => {
    const err = required(t)(value)
    if (err) return err
    const name = String(value).trim()
    if (!/^[A-Za-z0-9]([A-Za-z0-9-]{0,13}[A-Za-z0-9])?$/.test(name) || /^\d+$/.test(name)) {
        return t('common.computerName')
    }
    return null
}

// Administrator password rule (same rule as ValidateAdminPassword in internal/config/config.go):
//   - at least ADMIN_PASSWORD_MIN_LENGTH characters
//   - at least one upper case letter, one lower case letter, one digit and one special character
// A special character is an ASCII symbol (the non-alphanumeric characters of the Windows password
// complexity rule): ! " # $ % & ' ( ) * + , - . / : ; < = > ? @ [ \ ] ^ _ ` { | } ~
export const ADMIN_PASSWORD_MIN_LENGTH = 14
const SPECIAL_CHAR = /[!-\/:-@\[-`{-~]/

export const adminPassword = (t) => (value) => {
    const err = required(t)(value)
    if (err) return err
    const pw = String(value)
    const ok =
        [...pw].length >= ADMIN_PASSWORD_MIN_LENGTH &&
        /[A-Z]/.test(pw) &&
        /[a-z]/.test(pw) &&
        /[0-9]/.test(pw) &&
        SPECIAL_CHAR.test(pw)
    if (!ok) return t('common.passwordComplexity')
    return null
}

// The value must equal the field `otherKey` of the form.
export const sameAs = (t, otherKey) => (value, form) => {
    const err = required(t)(value)
    if (err) return err
    if (value !== form[otherKey]) return t('common.passwordMismatch')
    return null
}
