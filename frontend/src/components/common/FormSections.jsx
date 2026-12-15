import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import PathPicker from './PathPicker'
import HostItemPicker from './HostItemPicker'

// Renders the sections of a deploy screen: one card per section, one input per visible field.
export default function FormSections({ sections, form, fieldErrors, onChange, disabled = false }) {
    const { t } = useI18n()
    // The field whose path is being picked on the host: { field, value }
    const [picking, setPicking] = useState(null)

    const handlePicked = (path) => {
        // the same shape as the change event of an input, so the screens need no extra code
        onChange({ target: { name: picking.field.key, value: path, type: 'text' } })
        setPicking(null)
    }

    const cards = sections.map((section) => {
        const visibleFields = section.fields.filter((f) => !f.showIf || f.showIf(form))
        if (visibleFields.length === 0) return null

        return (
            <div className="card section-card mb-3" key={section.id}>
                <div className="card-body">
                    <h6 className="text-muted mb-3">
                        <i className={`bi ${section.headicon} me-2`}></i>
                        {section.heading}
                    </h6>
                    {visibleFields.map((f) => (
                        <div className="mb-3" key={f.key}>
                            <label className="form-label" htmlFor={`field-${f.key}`}>
                                {f.label}
                            </label>
                            {f.type === 'select' ? (
                                <select
                                    id={`field-${f.key}`}
                                    className={`form-select ${fieldErrors[f.key] ? 'is-invalid' : ''}`}
                                    name={f.key}
                                    value={form[f.key]}
                                    onChange={onChange}
                                    disabled={disabled}
                                >
                                    <option value="">{f.emptyLabel ?? t('common.select')}</option>
                                    {f.options.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                    {/* a value that is not in the list (a hand-edited alvd.json) must stay visible */}
                                    {form[f.key] && !f.options.some((opt) => opt.value === form[f.key]) && (
                                        <option value={form[f.key]}>{form[f.key]}</option>
                                    )}
                                </select>
                            ) : f.browse || f.pick ? (
                                <div className="input-group">
                                    <input
                                        id={`field-${f.key}`}
                                        type="text"
                                        className={`form-control ${fieldErrors[f.key] ? 'is-invalid' : ''}`}
                                        name={f.key}
                                        placeholder={f.placeholder || 'example'}
                                        value={form[f.key] ?? ''}
                                        onChange={onChange}
                                        readOnly={f.readOnly}
                                        disabled={disabled}
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={() => setPicking({ field: f, value: form[f.key] ?? '' })}
                                        disabled={disabled}
                                        title={t(f.browse ? `browse.hint.${f.browse.kind}` : `hostpick.hint.${f.pick}`)}
                                    >
                                        <i className="bi bi-folder2-open me-1" aria-hidden="true"></i>
                                        {t(f.browse ? 'browse.button' : 'hostpick.button')}
                                    </button>
                                </div>
                            ) : (
                                <input
                                    id={`field-${f.key}`}
                                    type={f.type === 'password' ? 'password' : 'text'}
                                    className={`form-control ${fieldErrors[f.key] ? 'is-invalid' : ''}`}
                                    name={f.key}
                                    placeholder={f.placeholder || 'example'}
                                    value={form[f.key] ?? ''}
                                    onChange={onChange}
                                    readOnly={f.readOnly}
                                    disabled={disabled}
                                    autoComplete={f.type === 'password' ? 'new-password' : 'off'}
                                />
                            )}
                            {f.help && <div className="form-text">{f.help}</div>}
                            {fieldErrors[f.key] && <div className="invalid-feedback d-block">{fieldErrors[f.key]}</div>}
                        </div>
                    ))}
                </div>
            </div>
        )
    })

    return (
        <>
            {cards}
            {picking &&
                (picking.field.browse ? (
                    <PathPicker
                        kind={picking.field.browse.kind}
                        extensions={picking.field.browse.extensions}
                        initialPath={picking.value}
                        title={`${t(`browse.title.${picking.field.browse.kind}`)}: ${picking.field.label}`}
                        onSelect={handlePicked}
                        onCancel={() => setPicking(null)}
                    />
                ) : (
                    <HostItemPicker
                        kind={picking.field.pick}
                        current={picking.value}
                        title={`${t(`hostpick.title.${picking.field.pick}`)}: ${picking.field.label}`}
                        onSelect={handlePicked}
                        onCancel={() => setPicking(null)}
                    />
                ))}
        </>
    )
}
