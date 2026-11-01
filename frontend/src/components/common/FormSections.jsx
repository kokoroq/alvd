import React from 'react'
import { useI18n } from '../../i18n'

// Renders the sections of a deploy screen: one card per section, one input per visible field.
export default function FormSections({ sections, form, fieldErrors, onChange, disabled = false }) {
    const { t } = useI18n()

    return sections.map((section) => {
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
                                    <option value="">{t('common.select')}</option>
                                    {f.options.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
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
}
