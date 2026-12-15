import {
    required,
    requiredSelect,
    positiveInteger,
    ipv4Address,
    prefixLength,
    ntpServers,
    timeZone,
    computerName,
    adminPassword,
    sameAs,
} from './validators'
import { GUEST_ADMIN_ACCOUNT } from './constants'
import { timeZoneOptions } from './timeZones'

// Section / field definitions shared by the recommended deploy and the auto deploy.
// Built from `t` so labels and errors follow the selected language.
//
// A section is { id, headicon, heading, fields }.
// A field is { key, label, type, placeholder?, help?, options?, emptyLabel?, showIf?, validate?, readOnly?, browse? }.
// `pick` ('switch' | 'adapter') adds a button that picks an existing virtual switch / physical adapter of the host.
// `browse` ({ kind: 'folder' | 'file', extensions? }) adds a button that picks a path on the Hyper-V host.
export const makeSections = (t) => {
    const eg = t('common.eg')
    const text = (key, placeholder, validate) => ({
        key,
        label: t(`f.${key}`),
        type: 'text',
        placeholder,
        validate,
    })

    return {
        vswitch: {
            id: 'vswitch',
            headicon: 'bi-router',
            heading: t('s.vswitch'),
            fields: [
                {
                    key: 'selectSwitch',
                    label: t('f.selectSwitch'),
                    type: 'select',
                    options: [
                        { value: 'existing', label: t('f.selectSwitch.existing') },
                        { value: 'new', label: t('f.selectSwitch.new') },
                    ],
                    validate: requiredSelect(t),
                },
                {
                    ...text('existExternalSwitchName', t('f.existExternalSwitchName.ph'), required(t)),
                    pick: 'switch',
                    showIf: (form) => form.selectSwitch === 'existing',
                },
                {
                    ...text('newExternalSwitchName', t('f.newExternalSwitchName.ph'), required(t)),
                    showIf: (form) => form.selectSwitch === 'new',
                },
                {
                    ...text('networkAdapterName', t('f.networkAdapterName.ph'), required(t)),
                    pick: 'adapter',
                    showIf: (form) => form.selectSwitch === 'new',
                },
            ],
        },
        paths: {
            id: 'paths',
            headicon: 'bi-sign-turn-left',
            heading: t('s.paths'),
            fields: [
                { ...text('vhdxPath', `${eg} C:\\Virtual Hard Disks\\`, required(t)), browse: { kind: 'folder' } },
                { ...text('vmConfigPath', `${eg} C:\\Hyper-V\\`, required(t)), browse: { kind: 'folder' } },
                {
                    ...text('isoPath', `${eg} C:\\ISO\\AzureLocal.iso`, required(t)),
                    browse: { kind: 'file', extensions: ['.iso'] },
                },
            ],
        },
        profile: {
            id: 'profile',
            headicon: 'bi-cpu',
            heading: t('s.profile'),
            fields: [
                text('nodeName', `${eg} AZL-Node01`, required(t)),
                text('vCPUCount', `${eg} 8`, positiveInteger(t)),
                text('vmMemory', `${eg} 32`, positiveInteger(t)),
                text('bootDiskSize', `${eg} 128`, positiveInteger(t)),
                text('s2DDiskCount', `${eg} 4`, positiveInteger(t)),
                text('s2DDiskSize', `${eg} 1024`, positiveInteger(t)),
            ],
        },
        // Recommended deploy: the credential of the VM that the user installed by hand
        vmCredential: {
            id: 'vmCredential',
            headicon: 'bi-key',
            heading: t('s.vmcred'),
            fields: [
                text('vmUsername', `${eg} Administrator`, required(t)),
                { ...text('vmPassword', `${eg} Password123456`, required(t)), type: 'password' },
            ],
        },
        // Auto deploy: the values Autounattend.xml sets in the guest OS
        guestOS: {
            id: 'guestOS',
            headicon: 'bi-motherboard',
            heading: t('s.guest'),
            fields: [
                { ...text('computerName', t('f.computerName.ph'), computerName(t)), help: t('f.computerName.help') },
                {
                    key: 'adminAccount',
                    label: t('f.adminAccount'),
                    type: 'text',
                    readOnly: true,
                    fixedValue: GUEST_ADMIN_ACCOUNT,
                },
                {
                    key: 'adminPassword',
                    label: t('f.adminPassword'),
                    type: 'password',
                    help: t('f.adminPassword.help'),
                    validate: adminPassword(t),
                },
                {
                    key: 'adminPasswordConfirm',
                    label: t('f.adminPasswordConfirm'),
                    type: 'password',
                    validate: sameAs(t, 'adminPassword'),
                },
            ],
        },
        network: {
            id: 'network',
            headicon: 'bi-pci-card-network',
            heading: t('s.network'),
            fields: [
                text('ipv4Address', `${eg} 192.168.1.100`, ipv4Address(t)),
                text('prefixLength', `${eg} 24`, prefixLength(t)),
                text('defaultGateway', `${eg} 192.168.1.1`, ipv4Address(t)),
                text('dnsAddress', `${eg} 192.168.1.1`, ipv4Address(t)),
            ],
        },
        ntp: {
            id: 'ntp',
            headicon: 'bi-clock',
            heading: t('s.ntp'),
            fields: [
                {
                    ...text('ntpServers', t('f.ntpServers.ph'), ntpServers(t)),
                    help: t('f.ntpServers.help'),
                },
                {
                    key: 'timeZone',
                    label: t('f.timeZone'),
                    type: 'select',
                    options: timeZoneOptions(),
                    emptyLabel: t('f.timeZone.none'),
                    help: t('f.timeZone.help'),
                    validate: timeZone(t),
                },
            ],
        },
    }
}

// Every field of the given sections
export const fieldsOf = (sections) => sections.flatMap((section) => section.fields)

// Initial form values: '' for every field (fields with a fixed value get it).
// Field keys do not depend on the language, so this can be called with an identity `t`.
export const buildInitialForm = (sections) =>
    Object.fromEntries(fieldsOf(sections).map((f) => [f.key, f.fixedValue ?? '']))

// Validates the visible fields of the sections. Returns { [fieldKey]: error message } (empty = valid).
export const validateSections = (sections, form) => {
    const errors = {}
    fieldsOf(sections).forEach((f) => {
        if (f.showIf && !f.showIf(form)) return
        if (!f.validate) return
        const message = f.validate(form[f.key], form)
        if (message) errors[f.key] = message
    })
    return errors
}
