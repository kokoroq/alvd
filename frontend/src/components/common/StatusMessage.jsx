import React from 'react'

// The alert box that shows the result of an action: { type: 'success'|'danger'|'info', text }.
export default function StatusMessage({ message }) {
    if (!message) return null
    return (
        <div
            className={`alert alert-${message.type}`}
            role="alert"
            style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
        >
            {message.text}
        </div>
    )
}
