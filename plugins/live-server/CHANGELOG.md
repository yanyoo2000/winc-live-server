# Changelog

## 0.1.2 - 2026-12-25

- Probe both IPv4 (`127.0.0.1`) and IPv6 (`::1`) loopback ports before binding so `localhost` / wildcard hosts reliably switch to a free port when another server already occupies the port on either stack.
- Retry on non-privileged `EACCES` (e.g. Windows excluded port ranges), guard against port `65535` overflow, fall back to an OS-assigned port if consecutive retries are exhausted, and log when the port is switched.

## 0.1.1 - 2026-12-23

- Handle `fs.watch` error events (e.g. when the served folder is deleted on Windows) and log a warning instead of crashing the server.

## 0.1.0 - 2026-12-23

- Initial release of `live-server` declarative plugin for Winc.
- Zero-dependency Node.js static HTTP server with SSE live reload and automatic port fallback.
- Toolbar button, context menus (file, tab, editor, folder, project), and `Alt+Shift+L` shortcut.
- Configurable port, bind host, auto-open browser, and live reload settings.
- English (`en-US`) and Simplified Chinese (`zh-CN`) localization.
