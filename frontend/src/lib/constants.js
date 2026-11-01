// Values shared by several components. None of them is display text (that lives in locales/*.js).

// Deploy method chosen on the connection screen
export const DEPLOY_MODES = {
    RECOMMENDED: 'recommended',
    AUTO: 'auto',
}

// Values of "currentPhase" in alvd.json (same values as internal/config/config.go)
export const PHASES = {
    RECOMMENDED_1: 'Phase.1',
    RECOMMENDED_2: 'Phase.2',
    AUTO: 'Auto',
}

// Event sent by the backend while the auto deploy runs (same value as app_deploy.go)
export const EVENT_AUTO_PROGRESS = 'alvd:auto-progress'

// Stages of the auto deploy, in the order they run (locale keys: auto.stage.<stage>)
export const AUTO_STAGES = ['createVM', 'unattendISO', 'installOS', 'dataDisks', 'setup']

// Account of the guest OS whose password Autounattend.xml sets
export const GUEST_ADMIN_ACCOUNT = 'Administrator'
