# live-server

A zero-dependency Winc declarative plugin to serve HTML files and folders with automatic browser live reload.

## Requirements

- [Node.js](https://nodejs.org/) (v18+ recommended, available in `PATH`)
- Winc terminal module enabled (`Settings -> Modules -> Terminal`)

## Features

- **Toolbar button** (`live-server`) when editing `.html` / `.htm` files
- **Context menus** on HTML files, tabs, editor (`Open with live-server`), folders (`Serve Folder with live-server`), and project root (`Serve Project with live-server`)
- **Shortcut**: `Alt+Shift+L` on HTML files
- **Live reload**: Watches files in the served directory and reloads open HTML pages via Server-Sent Events (SSE)
- **Auto port fallback**: Increments port automatically if the configured port is busy
- **Zero npm dependencies**: Runs directly with Node.js built-in modules

## Settings

| Key | Default | Description |
| --- | --- | --- |
| `port` | `4200` | Initial listening port |
| `host` | `localhost` | Bind host (`0.0.0.0` for LAN) |
| `openBrowser` | `true` | Open default browser on start |
| `liveReload` | `true` | Reload browser when files change |
