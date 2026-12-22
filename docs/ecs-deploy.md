# ECS 自动发布

GitHub Actions 的 [Project checks](../.github/workflows/check.yml) 在 main 的博客检查通过后上传同次构建的静态站和 API 包。ECS 每两分钟检查一次当前 main 的提交。它只接受本仓库该提交最近一次 push 或手动运行的成功结果，并从该次运行下载 `release-<SHA>`。GitHub 提供的 ZIP SHA-256 用于校验实际下载字节。

只改 `learn/` 或学习站工作流时，自动检查不会生成博客发布包，ECS 保持当前版本。如果上一次博客改动尚未部署，main 就被学习站提交推进，可在当前 main 手动运行 Project checks，重新生成配对包。

ECS 读取包中的知识版本，并与配套静态包和 `https://www.jayzou.me/reading-index.json` 核对。若静态站还没发布到该版本，ECS 等待下次检查。静态站走现有托管流程。浏览器直连 API 的构建使用 `VITE_API_BASE_URL=https://myapi.jayzou.me`。

## 一次性配置

在 GitHub 创建细粒度访问令牌。仓库仅选择 `jayzoou/jayzou.me`，Actions 权限设为 Read-only。此令牌用于下载产物和读取工作流，GitHub main 的公开 HEAD 查询不携带令牌。下载时 GitHub 返回短期 HTTPS 地址，ECS 跟随时不转发令牌。 [创建令牌](https://github.com/settings/personal-access-tokens/new) · [GitHub 产物下载权限](https://docs.github.com/en/rest/actions/artifacts#download-an-artifact)

在 ECS 的管理终端执行以下命令，再在提示处粘贴令牌。令牌保存在 root 持有的 0600 文件中，输入不回显。到期前可用同样方式更新。

```bash
sudo install -d -m 0750 /etc/jayzou
sudo bash -c 'umask 077; read -rsp "GitHub token: " token; printf "\n"; [[ $token == github_pat_* ]] || exit 1; printf "%s\n" "$token" > /etc/jayzou/github-artifact-token; chmod 600 /etc/jayzou/github-artifact-token'
```

在 ECS 确认 `/usr/local/bin/node` 为仓库支持的 Node 版本，并确认系统有 Python 3。把 `scripts/` 下列出的四个文件上传到 `~/jayzou-upload/`。以下命令沿用 `jayzou-api.service`、`/srv/jayzou/current`、`172.18.0.1:8787` 和现有 Nginx HTTPS 入口。

```bash
sudo install -m 0755 "$HOME/jayzou-upload/deploy-jayzou-api.sh" /usr/local/sbin/deploy-jayzou-api
sudo install -m 0644 "$HOME/jayzou-upload/deploy-jayzou-from-github.mjs" /usr/local/sbin/deploy-jayzou-from-github.mjs
sudo install -m 0644 "$HOME/jayzou-upload/jayzou-api-deploy.service" /etc/systemd/system/jayzou-api-deploy.service
sudo install -m 0644 "$HOME/jayzou-upload/jayzou-api-deploy.timer" /etc/systemd/system/jayzou-api-deploy.timer
sudo systemctl daemon-reload
sudo /usr/local/bin/node /usr/local/sbin/deploy-jayzou-from-github.mjs --check
sudo systemctl enable --now jayzou-api-deploy.timer
```

`--check` 验证主分支、下载、校验和与线上知识版本，然后清理临时包。首次预检通过后再启用 timer。

## 验收、暂停与回滚

首页和时间线页头的「在更新博客后台」来自主机上安装的 `/usr/local/sbin/deploy-jayzou-api`。已有主机需按上面的安装步骤更新这个脚本。新脚本在持有发布锁、准备安装运行依赖后到切换、健康检查或回滚结束期间维护空文件 `/srv/jayzou/.deploying`。确认 API 账号能查看此文件的元数据即可，无需赋予写权限。标记读写失败不阻断发布。单独运行 `--check` 或等待静态站更新时不会产生标记。

- GitHub 的检查结论与生产部署结论分别在 Actions 和 `sudo journalctl -u jayzou-api-deploy.service` 查看。成功切换后可请求 `https://myapi.jayzou.me/health`，并用浏览器验证一次真实聊天。
- 下载或校验失败时，生产链接仍指向当前版本。部署通过原脚本安装运行依赖并原子切换 `current`，检查本机健康和 Nginx 的 HTTPS 状态。新版启动失败或健康检查不符时，原脚本恢复上一版链接并重启旧服务。ECS 在切换前记录工作流运行编号。同次失败切换不会被 timer 反复尝试。需要重试时使用 Project checks → Run workflow，选 main 生成一个新的检查运行。
- 暂停自动发布可运行 `sudo systemctl disable --now jayzou-api-deploy.timer`。这会取消后续定时触发。查看本次 oneshot 是否仍在运行可用 `sudo systemctl status jayzou-api-deploy.service`。
- 手动发布或回滚沿用 `sudo /usr/local/sbin/deploy-jayzou-api /路径/api-<SHA>.tar.gz`。静态站若已更新，也恢复其配套版本。服务文件、模型配置和 SQLite 账本在发布包之外。
