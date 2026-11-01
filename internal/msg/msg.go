// Package msg defines how the backend talks to the UI without owning any display text.
//
// The backend only returns message codes (and their {placeholder} values). The texts live in
// frontend/src/locales/*.js, so adding a language never requires a Go change.
package msg

import (
	"errors"
	"fmt"
)

// Params holds the {placeholder} values of a message.
type Params map[string]string

// Message is a code (a key of the locale files) with its parameters.
type Message struct {
	Code   string
	Params Params
}

// Error is an error the UI shows as the localized message Code.
// Text is the English description that is written to log files.
type Error struct {
	Code   string
	Params Params
	Text   string
	Cause  error
}

// New builds an Error. The English text is built from format and args.
func New(code string, params Params, format string, args ...any) *Error {
	return &Error{Code: code, Params: params, Text: fmt.Sprintf(format, args...)}
}

// Wrap is like New but keeps the underlying cause.
func Wrap(code string, params Params, cause error, format string, args ...any) *Error {
	e := New(code, params, format, args...)
	e.Cause = cause
	return e
}

func (e *Error) Error() string {
	if e.Cause != nil {
		return e.Text + ": " + e.Cause.Error()
	}
	return e.Text
}

func (e *Error) Unwrap() error { return e.Cause }

// As returns the first *Error found in the chain of err.
func As(err error) (*Error, bool) {
	var e *Error
	if errors.As(err, &e) {
		return e, true
	}
	return nil, false
}
