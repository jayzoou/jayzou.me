# ECS 自动发布

`.github/workflows/check.yml` 的 `deploy` 依赖 `check`。启用后，`main` 的 push 和手动运行使用同次检查打出的两个包；PR 只运行检查。部署串行，新的 push 可以替换旧检查，已经开始的生产部署可以完成。发布前重新检查 `main` 的 HEAD，并比较 API 包、静态包和 `https://www.jayzou.me/reading-index.json` 的知识版本。静态站按现有托管流程发布。若浏览器直连 `myapi.jayzou.me`，用同一提交和 `VITE_API_BASE_URL=https://myapi.jayzou.me` 构建静态站。

## 一次性开通

### 阿里云

1. 在生产 ECS 同地域准备私有 OSS Bucket。发布对象放在 `jayzou-api/` 下，可以给 `jayzou-api/releases/` 配置对象保留期限，ECS 上的版本目录继续保留用于回滚。
2. 给实例绑定 RAM 角色，保留实例已有授权，并授予 `oss:GetObject` 到 `acs:oss:*:*:<Bucket>/jayzou-api/*`。在 ECS 安装 [ossutil 2.4.1](https://help.aliyun.com/zh/oss/developer-reference/ossutil-overview/) 到 `/usr/local/bin/ossutil`。脚本使用实例角色和同地域 OSS 内网地址。
3. 在 RAM 创建 [GitHub OIDC 身份提供商和角色](https://github.com/aliyun/configure-aliyun-credentials-action)。发行方为 `https://token.actions.githubusercontent.com`，Audience 为 `sts.aliyuncs.com`。角色信任策略的 `oidc:sub` 用 `StringEquals` 限定为 `repo:jayzoou/jayzou.me:environment:Production`，同时限定 `oidc:iss` 和 `oidc:aud` 为上述发行方和 Audience。
4. 为该 GitHub 角色授予如下权限。把尖括号中的字段替换为实际值。`CommandId` 来自下面创建的固定云助手命令。 [InvokeCommand 权限](https://help.aliyun.com/en/ecs/developer-reference/api-ecs-2014-05-26-invokecommand) · [DescribeInvocationResults 权限](https://help.aliyun.com/en/ecs/developer-reference/api-ecs-2014-05-26-describeinvocationresults)

```json
{
  "Version": "1",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["oss:PutObject", "oss:GetObject"],
      "Resource": ["acs:oss:*:*:<Bucket>/jayzou-api/*"]
    },
    {
      "Effect": "Allow",
      "Action": ["ecs:InvokeCommand", "ecs:DescribeInvocationResults"],
      "Resource": [
        "acs:ecs:<Region>:<AccountId>:instance/<InstanceId>",
        "acs:ecs:<Region>:<AccountId>:command/<CommandId>"
      ]
    }
  ]
}
```

### ECS

把两个脚本传到管理账号的 `~/jayzou-upload/`，使用 root 持有的副本执行。部署仍使用当前的 `jayzou-api.service`、`/srv/jayzou/current`、`172.18.0.1:8787` 和 Nginx HTTPS 入口。

```bash
sudo install -m 0755 "$HOME/jayzou-upload/deploy-jayzou-api.sh" /usr/local/sbin/deploy-jayzou-api
sudo install -m 0755 "$HOME/jayzou-upload/deploy-jayzou-from-oss.sh" /usr/local/sbin/deploy-jayzou-from-oss
sudo sh -c 'umask 077; set -C; cat > /etc/jayzou/deploy-oss.env' <<'EOF'
OSS_BUCKET=替换为私有Bucket名称
OSS_REGION=替换为ECS和Bucket的地域ID
OSS_ECS_ROLE=替换为ECS绑定的RAM角色名称
EOF
```

在 ECS 云助手保存一个 **Linux Shell** 命令，名称 `jayzou-api-release`，执行身份 `root`，超时 `900` 秒，关闭自定义参数。只保存，首次触发由 GitHub 上传发布请求后发起。命令内容如下。 [创建云助手命令](https://help.aliyun.com/en/ecs/user-guide/create-a-command)

```bash
#!/bin/bash
exec /usr/local/sbin/deploy-jayzou-from-oss
```

### GitHub

使用仓库现有的 `Production` Environment，将部署分支限定为 `main`。在该环境添加以下 **Variables**。OIDC 主题里的环境名与 workflow 保持同样的大小写。所有这些值都是资源标识，百炼配置仍从服务器环境文件读取。

| 变量 | 值 |
| --- | --- |
| `ECS_REGION` | ECS 与 Bucket 的地域 ID |
| `ECS_INSTANCE_ID` | 生产实例 ID |
| `ECS_COMMAND_ID` | `jayzou-api-release` 的云助手命令 ID |
| `ECS_RELEASE_BUCKET` | 私有 Bucket 名称 |
| `ALIYUN_OIDC_PROVIDER_ARN` | GitHub OIDC 提供商 ARN |
| `ALIYUN_DEPLOY_ROLE_ARN` | 供 GitHub Actions 扮演的 RAM 角色 ARN |

最后添加**仓库级** Variables `ECS_DEPLOY_ENABLED=true`。可以从 Actions 的 **Project checks → Run workflow → main** 触发首轮，然后每次推送 `main` 都会按同样流程走。删除这个变量或改为 `false` 可以暂停后续自动部署。

## 验收与回滚

- GitHub 把 API 包写入按 SHA 和 SHA-256 寻址的 OSS 对象，再发布本次运行的请求。云助手核对下载包的 SHA-256，调用与手动部署相同的脚本，并返回此次运行的提交和运行编号。GitHub 等到对应结果成功才将 job 标记为成功。
- 脚本在安装依赖后原子切换 `current`，重启 systemd。它核对本机 `/health` 的知识版本，再经本机 Nginx 的实际 HTTPS 虚拟主机检查同一版本和百炼启用状态。此过程只请求健康接口。任何这类验收失败会恢复上一版链接、重启旧服务，并使 job 失败。下载和安装阶段失败时，生产链接尚未切换。
- 查看 Actions 的 `Deploy blog API to ECS` 对应日志、云助手执行记录和 `journalctl -u jayzou-api`。发布成功后可从读者网络访问 `https://myapi.jayzou.me/health` 并用浏览器体验一次真实聊天。真实模型可用性单独验收。
- 手动部署沿用 `sudo /usr/local/sbin/deploy-jayzou-api /路径/api-<SHA>.tar.gz`。如果需要在一次成功发布后手动回滚，可以用同一命令提供上一版压缩包。静态站若已更新，也恢复其配套版本。服务文件、模型配置和 SQLite 账本不在发布包内。
