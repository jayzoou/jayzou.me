# 博客与学习站自动发布

[博客检查](../.github/workflows/check.yml)和[学习站检查](../.github/workflows/learn.yml)分别调用[发布工作流](../.github/workflows/deploy.yml)。每站使用自己的 Vercel 项目、GitHub Environment 和生产队列。PR 只检查。推送 main 后，只有受影响且通过检查的站点能发布。只改测试或工作流时运行检查，README 和 docs 变更跳过构建。

## 一次性接入

默认两个发布开关都关闭。未配置开关时，main 上有发布内容的检查仍会上传产物。博客保留 `release-<SHA>` 的包名和原有目录布局。已有 Vercel Git 自动部署和 ECS 定时任务需要在接管时分别调整，合并仓库代码本身不会更新服务器。

| 站点 | GitHub Environment | 仓库 Actions 变量 | 正式域名 |
| --- | --- | --- | --- |
| 博客 | `blog-production` | `BLOG_DEPLOY_ENABLED` | `www.jayzou.me` |
| 学习站 | `learn-production` | `LEARN_DEPLOY_ENABLED` | `learn.jayzou.me` |

1. 在目标站的 Environment 限定 main 分支。分别配置环境变量 `VERCEL_ORG_ID`、`VERCEL_PROJECT_ID` 和环境密钥 `VERCEL_TOKEN`。受部署保护的候选地址还需环境密钥 `VERCEL_AUTOMATION_BYPASS_SECRET`。两个项目使用各自的权限。无人值守环境不设人工审批。
2. 在 Vercel 核对该项目正式域名已经指向一个可恢复的部署。发布时核对域名绑定和项目 ID，找不到基线时会停止。博客构建使用 `https://myapi.jayzou.me`。仓库变量 `VITE_LEARN_ORIGIN` 保持空白，学习站正式开放后再设置。
3. 先让默认关闭开关的代码完成一次正常博客检查。等待旧链路完成已有发布，记录当前 Vercel 部署和 ECS 的 `current`，备份旧发布脚本。按下文更新 ECS。在同一切换窗口停止博客项目原有的 Git 自动生产发布，保留原域名和生产版本，避免两个入口抢占生产域名。
4. 只将仓库变量 `BLOG_DEPLOY_ENABLED` 设为 `true`，在 main 触发一次 Project checks，观察第一次自动切换。之后推送即可。若首轮接管失败，核对上一个域名绑定和 API 健康状态，必要时关闭该变量并恢复旧脚本和原有生产触发器。
5. 学习站仅生成 `learn-release-<SHA>`。正式上线时再创建独立项目和初始部署，配置域名与该站的环境，完成基线验收后才开启 `LEARN_DEPLOY_ENABLED`。静态包只取通过[公开版核验](../learn/README.md#公开版预检)的 `build/learn-public/` 和单独生成的 `release.json`，不含个人工作台、预渲染模块、测试和博客 API。搜索引擎策略另行调整。

## ECS 安装

在 GitHub 创建细粒度访问令牌。仓库仅选择 `jayzoou/jayzou.me`，Actions 权限设为 Read-only。此令牌用于下载产物和读取工作流，GitHub main 的公开 HEAD 查询不携带令牌。下载时 GitHub 返回短期 HTTPS 地址，ECS 跟随时不转发令牌。 [创建令牌](https://github.com/settings/personal-access-tokens/new) · [GitHub 产物下载权限](https://docs.github.com/en/rest/actions/artifacts#download-an-artifact)

在 ECS 的管理终端执行以下命令，再在提示处粘贴令牌。令牌保存在 root 持有的 0600 文件中，输入不回显。到期前可用同样方式更新。

```bash
sudo install -d -m 0750 /etc/jayzou
sudo bash -c 'umask 077; read -rsp "GitHub token: " token; printf "\n"; [[ $token == github_pat_* ]] || exit 1; printf "%s\n" "$token" > /etc/jayzou/github-artifact-token; chmod 600 /etc/jayzou/github-artifact-token'
```

沿用 Node、Python 3、`jayzou-api.service`、`/srv/jayzou/current`、`172.18.0.1:8787` 和 Nginx HTTPS 入口。将下列文件从仓库 `scripts/` 复制到 `~/jayzou-upload/`，保留 `release/` 子目录。先停定时触发，再确认没有进行中的切换。

```bash
sudo systemctl stop jayzou-api-deploy.timer
sudo systemctl status jayzou-api-deploy.service
```

确认服务空闲后安装。

```bash
sudo install -d -m 0755 /usr/local/sbin/release
sudo install -m 0644 "$HOME/jayzou-upload/release/manifest.mjs" /usr/local/sbin/release/manifest.mjs
sudo install -m 0755 "$HOME/jayzou-upload/deploy-jayzou-api.sh" /usr/local/sbin/deploy-jayzou-api
sudo install -m 0644 "$HOME/jayzou-upload/deploy-jayzou-from-github.mjs" /usr/local/sbin/deploy-jayzou-from-github.mjs
sudo install -m 0644 "$HOME/jayzou-upload/jayzou-api-deploy.service" /etc/systemd/system/jayzou-api-deploy.service
sudo install -m 0644 "$HOME/jayzou-upload/jayzou-api-deploy.timer" /etc/systemd/system/jayzou-api-deploy.timer
sudo systemctl daemon-reload
sudo systemctl enable --now jayzou-api-deploy.timer
```

首次上线前没有 `release.json` 时，轮询保留旧 API。第一份清单上线后可运行 `sudo /usr/local/bin/node /usr/local/sbin/deploy-jayzou-from-github.mjs --check` 独立检查当前产物。该命令不切换版本。

## 版本选择与验收

- 两站发布 ID 都由完整 SHA、检查运行 ID 和尝试次数组成。博客的静态包和 API 包各带同一份 `release.json`。浏览器测试使用同源测试 API，启用生产时再用正式 API 地址生成静态文件，重新检查内容、知识库与性能预算。发布任务只解包这次检查的静态产物。
- [Vercel 候选部署](https://vercel.com/docs/cli/deploy#skip-domain)使用预构建文件。发布前两次比较当前提交到 main 的改动范围，另一站的提交不会使本次发布失效。验证候选清单、标题、深链接和入口脚本，确认域名仍属于原部署后再切换。正式地址再次验收，并用 Chromium 操作页面。博客只打开聊天输入区，不请求模型。
- ECS 每两分钟读取 `https://www.jayzou.me/release.json`，用它定位本仓库 main 上的博客检查，确认提交属于 main 历史、来源、运行编号、尝试次数和产物摘要。发布任务正在等待 API 时，工作流还没结束，ECS 要求同次检查任务已成功且博客发布任务正在运行。更名这两个任务时同步更新脚本与测试。
- ECS 比较静态包、API 包、线上清单和 `reading-index.json`。下载完成及安装依赖后重新检查版本。加锁切换 `current`，验证本机和 Nginx 入口，保留原有 `.deploying` 标记。线上 `https://myapi.jayzou.me/health` 的 `releaseId` 和 `knowledgeVersion` 都匹配后，博客发布才算成功。静态站与 API 先后切换，短时间内两个版本须能兼容。
- 可在 Actions、GitHub Environments 和 `sudo journalctl -u jayzou-api-deploy.service` 查看状态。用 `node --test scripts/release.test.mjs scripts/deploy-jayzou-from-github.test.mjs` 验证范围判断、版本选择、重试、回滚和产物校验。

## 失败与恢复

检查失败保留线上版本。下载中断或静态资源还在传播时定时任务会重试。对同一发布，ECS 最多尝试三次实际切换，重试间隔至少两分钟、四分钟。健康检查失败立即恢复旧 API。发布任务等待 API 约 16 分钟，验收失败时仅当域名仍指向本次候选才请求 [Vercel 回滚](https://vercel.com/docs/cli/rollback)，避免覆盖其他发布。

若 API 已更新而静态站随后回滚，ECS 在确认原发布运行失败、取消或超时，且线上版本与本机 `previous` 和知识索引一致后，才允许退回该版本。旧版首次迁移没有清单时，只允许恢复原 SHA 目录。正常流程拒绝倒退。密钥失效、托管平台故障、回滚失败或任务被强制终止时仍需查看失败日志并核对两端。修复后重新运行整套工作流，避免使用另一轮的旧包。

暂停发布时关闭对应的仓库开关。若要暂停 ECS 轮询，执行 `sudo systemctl disable --now jayzou-api-deploy.timer`。定时器不会中断已经开始的切换。紧急手工恢复须同时核对 Vercel 和 API 的配套版本，保留服务配置、模型密钥以及 SQLite 账本。
