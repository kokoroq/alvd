import { describe, it, expect } from 'vitest'
import { LANGUAGES } from './i18n'
import { formatResult } from './lib/result'
import ja from './locales/ja'

describe('i18n', () => {
    it('finds every locale file by itself (add a language = add a file)', () => {
        const codes = LANGUAGES.map((l) => l.code)
        expect(codes).toContain('ja')
        expect(codes).toContain('en')
        expect(codes[0]).toBe('ja')
        expect(LANGUAGES.find((l) => l.code === 'en').label).toBe('English')
    })
})

describe('formatResult', () => {
    const t = (key, params) => (ja[key] ?? key).replace(/\{(\w+)\}/g, (_, n) => params?.[n] ?? `{${n}}`)

    it('joins the message, the notice and the log location', () => {
        const text = formatResult(t, {
            code: 'msg.conn.verified',
            noticeCode: 'msg.trusted.added',
            noticeParams: { host: 'hv01' },
            log: 'C:\\l.log',
        })
        expect(text.split('\n')).toEqual([
            ja['msg.conn.verified'],
            'TrustedHostsに hv01 を追加しました。',
            'ログファイル: C:\\l.log',
        ])
    })

    it('shows the detail only when there is no log file', () => {
        expect(formatResult(t, { code: 'msg.auto.failed', detail: 'why' })).toBe(`${ja['msg.auto.failed']}\nwhy`)
        expect(formatResult(t, { code: 'msg.auto.failed', log: 'l', detail: 'why' })).not.toContain('why')
    })
})
