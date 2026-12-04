# Replit 平台说明

项目目标、结构、安装、开发命令和交付检查统一见 [README.md](./README.md)，AI 开发约束见 [AGENTS.md](./AGENTS.md)。

- `.replit` 使用 `nodejs-22` 模块；实际运行环境须满足 `package.json` 的 Node/npm 版本要求。
- Run 工作流执行 `npm run dev`，同时启动 Vite 和回环地址上的 Node API。只将前端 5000 端口映射至外部端口 80。若用外部预览域名，须将实际预览来源加到服务端的 `ALLOWED_ORIGINS`。
- `vite.config.ts` 保留 Vite 的 `0.0.0.0:5000` 和 WebSocket 热更新配置，以兼容代理环境。
- 静态部署执行 `npm run build` 并发布 `dist/`。Node 服务另行部署同一次构建生成的 `build/api/`。静态部署前设置前端的 `VITE_API_BASE_URL`，服务端按实际域名设置 `ALLOWED_ORIGINS`。具体发布和回滚步骤见 [README](./README.md#生产部署)。
- 本地验证不能证明 Replit 平台环境或代理可用；在该平台重新部署时，检查运行时版本、HMR 和深层 URL 访问。
