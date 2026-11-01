import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VARIABLE_KEYS, pickVariables, toVariables } from './variables'
import { PHASES } from './constants'

describe('alvd.json keys', () => {
    // The file is shared by the recommended deploy and the auto deploy, and by the backend:
    // the keys must be exactly the json tags of Variables in internal/config/config.go
    it('are the json tags of the backend', () => {
        const go = readFileSync(resolve(process.cwd(), '../internal/config/config.go'), 'utf8')
        const struct = go.slice(
            go.indexOf('type Variables struct'),
            go.indexOf('\n}\n', go.indexOf('type Variables struct'))
        )
        // schemaVersion is the format version, stamped by the backend: it is not a form value
        const tags = [...struct.matchAll(/`json:"(\w+)"`/g)].map((m) => m[1]).filter((k) => k !== 'schemaVersion')
        expect([...VARIABLE_KEYS].sort()).toEqual([...tags].sort())
    })

    it('never carry passwords or other form-only values', () => {
        const form = { nodeName: 'n', adminPassword: 'secret', vmPassword: 'secret2', adminAccount: 'Administrator' }
        const payload = toVariables(form, PHASES.AUTO)
        expect(JSON.stringify(payload)).not.toContain('secret')
        expect(Object.keys(payload).sort()).toEqual([...VARIABLE_KEYS].sort())
        expect(payload.currentPhase).toBe('Auto')
    })

    it('do not include schemaVersion (the backend writes and checks it)', () => {
        expect(VARIABLE_KEYS).not.toContain('schemaVersion')
        expect(pickVariables({ schemaVersion: 2, nodeName: 'n' })).not.toHaveProperty('schemaVersion')
    })

    it('read a file of the previous version (no computerName) and of the other deploy method', () => {
        const old = pickVariables({ currentPhase: 'Phase.2', nodeName: 'AZL-Node01', unknownKey: 1 })
        expect(old.computerName).toBe('')
        expect(old.nodeName).toBe('AZL-Node01')
        expect(old.unknownKey).toBeUndefined()
    })
})
