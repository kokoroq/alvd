import { PHASES } from './constants'

// Keys of alvd.json (the fields of ALVDVariables in internal/config/config.go).
// The recommended deploy and the auto deploy read and write the same file.
// Only these keys are sent to the backend or saved: passwords and other form-only values never are.
export const VARIABLE_KEYS = [
    'currentPhase',
    'selectSwitch',
    'newExternalSwitchName',
    'networkAdapterName',
    'existExternalSwitchName',
    'vhdxPath',
    'vmConfigPath',
    'isoPath',
    'nodeName',
    'vCPUCount',
    'vmMemory',
    'bootDiskSize',
    's2DDiskCount',
    's2DDiskSize',
    'computerName',
    'ipv4Address',
    'prefixLength',
    'defaultGateway',
    'dnsAddress',
    'ntpServers',
    'timeZone',
]

// Picks the keys of alvd.json from a form (or a loaded file); missing keys become ''.
export const pickVariables = (source = {}) => Object.fromEntries(VARIABLE_KEYS.map((key) => [key, source[key] ?? '']))

// The payload for the backend: the form values of alvd.json with the given phase.
export const toVariables = (form, phase) => ({
    ...pickVariables(form),
    currentPhase: phase ?? form.currentPhase ?? PHASES.RECOMMENDED_1,
})
