import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createBackendMock, failResult } from '../test/mocks'

const backend = vi.hoisted(() => ({ current: null }))
vi.mock('../../wailsjs/go/main/App', async () => (await import('../test/mocks')).moduleOf(backend))
vi.mock('../../wailsjs/runtime/runtime', () => ({ Environment: async () => ({ platform: 'windows' }) }))

import ConnectionPage from './ConnectionPage'
import { I18nProvider } from '../i18n'
import ja from '../locales/ja'

const renderPage = () => {
    window.localStorage.setItem('alvd.lang', 'ja')
    const onSaved = vi.fn()
    render(
        <I18nProvider>
            <ConnectionPage onSaved={onSaved} />
        </I18nProvider>
    )
    return onSaved
}

const fillRemote = async (user) => {
    await user.type(screen.getByPlaceholderText(ja['conn.hostPh']), 'hv01')
    await user.type(screen.getByPlaceholderText(ja['conn.usernamePh']), 'admin')
    await user.type(document.querySelector('input[name="password"]'), 'pw')
}

beforeEach(() => {
    cleanup()
    backend.current = createBackendMock()
})

describe('ConnectionPage: deploy method', () => {
    it('goes on with the recommended deploy without any notice', async () => {
        const user = userEvent.setup()
        const onSaved = renderPage()
        expect(document.getElementById('deployMode-recommended').checked).toBe(true)
        await fillRemote(user)
        await user.click(screen.getByText(ja['conn.saveNext']))
        await waitFor(() => expect(onSaved).toHaveBeenCalledWith('hv01', false, 'recommended'))
        expect(screen.queryByText(ja['autoWarn.title'])).toBeNull()
    })

    it('shows the unsupported-method notice when the auto deploy is selected and goes on only after the confirmation', async () => {
        const user = userEvent.setup()
        const onSaved = renderPage()
        await fillRemote(user)
        await user.click(document.getElementById('deployMode-auto'))
        expect(screen.getByText(ja['conn.mode.auto.warn'])).toBeTruthy()

        await user.click(screen.getByText(ja['conn.saveNext']))
        expect(screen.getByText(ja['autoWarn.title'])).toBeTruthy()
        expect(screen.getByText(ja['autoWarn.item1'])).toBeTruthy()
        // nothing happened yet
        expect(backend.current.SaveCredential).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()

        // the button is disabled until the notice is acknowledged
        const proceed = screen.getByText(ja['autoWarn.proceed'])
        expect(proceed.disabled).toBe(true)
        await user.click(screen.getByLabelText(ja['autoWarn.confirm']))
        expect(proceed.disabled).toBe(false)
        await user.click(proceed)

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith('hv01', false, 'auto'))
        expect(backend.current.SaveCredential).toHaveBeenCalledTimes(1)
        // the deploy method is not part of the credential that is sent to the backend
        expect(backend.current.SaveCredential.mock.calls[0][0]).not.toHaveProperty('deployMode')
    })

    it('stays on the screen when the notice is cancelled', async () => {
        const user = userEvent.setup()
        const onSaved = renderPage()
        await fillRemote(user)
        await user.click(document.getElementById('deployMode-auto'))
        await user.click(screen.getByText(ja['conn.saveNext']))
        await user.click(screen.getByText(ja['common.cancel']))
        expect(screen.queryByText(ja['autoWarn.title'])).toBeNull()
        expect(backend.current.SaveCredential).not.toHaveBeenCalled()
        expect(onSaved).not.toHaveBeenCalled()
    })

    it('shows the localized text of a backend failure code', async () => {
        backend.current.SaveCredential = vi.fn(async () => failResult('msg.conn.required'))
        const user = userEvent.setup()
        const onSaved = renderPage()
        await fillRemote(user)
        await user.click(screen.getByText(ja['conn.saveNext']))
        await waitFor(() => expect(screen.getByText(ja['msg.conn.required'])).toBeTruthy())
        expect(onSaved).not.toHaveBeenCalled()
    })
})
