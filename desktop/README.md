# Vishn AI Desktop

Vishn AI Desktop is a Tauri 2 desktop shell for the hosted Vishn AI customer workspace.

## Runtime model

- Opens the official Vishn AI customer workspace in a dedicated native webview.
- Uses the same server-side account, authentication and workspace APIs as the browser.
- Requires an internet connection.
- Does not store a separate local CRM database or copy customer records to the device.
- Navigation is restricted to `nodus-official.pages.dev`.

## Build

The GitHub Actions workflow `.github/workflows/desktop-release.yml` builds Windows, macOS and Linux installers when a tag matching `desktop-v*` is pushed. The workflow creates a draft GitHub release; inspect and test its installers before publishing.

To trigger a build:

```bash
git tag desktop-v0.1.0
git push origin desktop-v0.1.0
```

The application is not code-signed or notarized yet. Users may see operating-system publisher warnings until signing credentials and notarization are configured. Compilation alone does not establish production readiness.
