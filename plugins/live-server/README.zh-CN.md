# live-server

零依赖的 Winc 声明式插件，像 VS Code 的 Live Server 一样一键启动本地静态 HTTP 服务，支持保存文件自动刷新浏览器（Live Reload）。

## 环境要求

- 本机已安装 [Node.js](https://nodejs.org/)（建议 v18+，且 `node` 在 `PATH` 中）
- 在 Winc 中开启终端模块（`设置 -> 模块 -> 终端`）

## 功能

- **工具栏一键启动**：打开 `.html` / `.htm` 文件时，在工具栏显示 `live-server` 按钮
- **右键菜单**：
  - HTML 文件 / 标签页 / 编辑区右键：`用 live-server 打开`
  - 目录右键：`在此目录启动 live-server`
  - 项目根右键：`在项目根目录启动 live-server`
- **快捷键**：在 HTML 文件中按 `Alt+Shift+L` 快速启动
- **热刷新（Live Reload）**：基于 SSE 监听目录文件变化，保存后自动刷新页面
- **端口冲突自动顺延**：默认 4200 端口，被占用时自动尝试下一端口
- **零 npm 依赖**：仅使用 Node.js 内置模块，离线秒启

## 设置项

| 键名 | 默认值 | 说明 |
| --- | --- | --- |
| `port` | `4200` | 默认监听端口 |
| `host` | `localhost` | 绑定地址（改 `0.0.0.0` 可局域网访问） |
| `openBrowser` | `true` | 启动后自动打开浏览器 |
| `liveReload` | `true` | 文件变动时自动刷新浏览器 |
