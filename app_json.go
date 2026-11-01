package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"

	"alvd/internal/applog"
	"alvd/internal/config"
	"alvd/internal/msg"
)

// jsonFilters are the file filters of the save / open dialogs.
var jsonFilters = []wailsruntime.FileFilter{
	{DisplayName: "JSON Files (*.json)", Pattern: "*.json"},
}

// SaveJSONFile opens a native "save as" dialog and writes the given variables as JSON to
// whatever path the user chooses. dialogTitle is the (localized) title of the dialog.
func (a *App) SaveJSONFile(vars ALVDVariables, dialogTitle string) JSONFileResult {
	lg := applog.New(appVersion, "save-config")
	defer lg.Close()
	lg.Infof("Parameters: %s", config.ForLog(vars))

	data, err := config.Marshal(vars)
	if err != nil {
		return toJSONFileResult(fail(lg, msg.JSONSaveFailed, saveError(err)))
	}

	path, err := wailsruntime.SaveFileDialog(a.ctx, wailsruntime.SaveDialogOptions{
		Title:           dialogTitle,
		DefaultFilename: config.FileName,
		Filters:         jsonFilters,
	})
	if err != nil {
		return toJSONFileResult(fail(lg, msg.JSONSaveFailed, saveError(err)))
	}
	if strings.TrimSpace(path) == "" {
		// User cancelled the dialog; this is not an error condition.
		lg.Infof("Save was cancelled by the user")
		return JSONFileResult{Code: msg.JSONSaveCancelled}
	}

	// If the user didn't type an extension, default to .json
	if strings.ToLower(filepath.Ext(path)) != ".json" {
		path += ".json"
	}
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return toJSONFileResult(fail(lg, msg.JSONSaveFailed, saveError(err)))
	}
	if err := os.WriteFile(path, data, 0644); err != nil {
		return toJSONFileResult(fail(lg, msg.JSONSaveFailed, saveError(err)))
	}

	lg.Infof("Saved the configuration file: %s (%d bytes)", path, len(data))
	res := toJSONFileResult(succeed(lg, false, msg.JSONSaved, msg.Params{"path": path, "bytes": fmt.Sprint(len(data))}))
	res.JSONPath, res.JSONData = path, vars
	return res
}

// LoadJSONFile opens a native "open" dialog, letting the user pick any JSON file,
// then reads and parses it into ALVDVariables.
// The file may come from the recommended deploy or the auto deploy: both use the same format.
func (a *App) LoadJSONFile(dialogTitle string) JSONFileResult {
	lg := applog.New(appVersion, "load-config")
	defer lg.Close()

	path, err := wailsruntime.OpenFileDialog(a.ctx, wailsruntime.OpenDialogOptions{
		Title:   dialogTitle,
		Filters: jsonFilters,
	})
	if err != nil {
		return toJSONFileResult(fail(lg, msg.JSONLoadFailed, loadError(err)))
	}
	if strings.TrimSpace(path) == "" {
		// User cancelled the dialog; this is not an error condition.
		lg.Infof("Load was cancelled by the user")
		return JSONFileResult{Code: msg.JSONLoadCancelled}
	}
	lg.Infof("Selected file: %s", path)

	raw, err := os.ReadFile(path)
	if err != nil {
		res := toJSONFileResult(fail(lg, msg.JSONLoadFailed, loadError(err)))
		res.JSONPath = path
		return res
	}

	parsed, err := config.Parse(raw)
	if err != nil {
		res := toJSONFileResult(fail(lg, msg.JSONLoadFailed, loadError(err)))
		res.JSONPath = path
		return res
	}
	vars := parsed.Vars

	lg.Infof("Loaded the configuration file: %s (%d bytes, schemaVersion: %d)", path, len(raw), parsed.FileVersion)
	lg.Infof("Parameters: %s", config.ForLog(vars))
	out := succeed(lg, false, msg.JSONLoaded, msg.Params{"path": path})
	if parsed.Newer {
		// Written by a newer ALVD: loaded as far as possible; tell the user to check the values.
		lg.Warnf("The file has a newer schemaVersion (%d) than this version supports (%d)", parsed.FileVersion, config.SchemaVersion)
		out.NoticeCode = msg.JSONNewerSchema
		out.NoticeParams = msg.Params{"fileVersion": fmt.Sprint(parsed.FileVersion), "supported": fmt.Sprint(config.SchemaVersion)}
	}
	res := toJSONFileResult(out)
	res.JSONPath, res.JSONData = path, vars
	return res
}

func saveError(err error) error {
	return msg.Wrap(msg.JSONSaveFailed, msg.Params{"detail": err.Error()}, err, "failed to save the configuration file")
}

func loadError(err error) error {
	return msg.Wrap(msg.JSONLoadFailed, msg.Params{"detail": err.Error()}, err, "failed to load the configuration file")
}
