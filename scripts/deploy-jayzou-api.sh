#!/usr/bin/env bash
set -euo pipefail

root=/srv/jayzou
service=jayzou-api
node=/usr/local/bin/node
health_url=http://172.18.0.1:8787/health

if [[ $EUID != 0 || $# != 1 ]]; then
  echo "用法：sudo bash deploy-jayzou-api.sh /绝对路径/api-<SHA>.tar.gz" >&2
  exit 1
fi

exec 9>"$root/.deploy.lock"
flock -n 9 || { echo "已有一个发布在运行。" >&2; exit 1; }

if [[ $1 == --restore-previous ]]; then
  release=$(readlink -e "$root/previous")
  [[ $release == "$root/releases/${JAYZOU_RELEASE:?}" && -d "$release/api" ]]
else
  archive=$(realpath -- "$1")
  if [[ ! -f "$archive" || ! ${archive##*/} =~ ^api-([0-9a-f]{40})\.tar\.gz$ ]]; then
    echo "请使用 GitHub Actions 生成的 api-<完整 SHA>.tar.gz。" >&2
    exit 1
  fi
  sha=${BASH_REMATCH[1]}
  id=${JAYZOU_RELEASE:-$sha}
  [[ $id =~ ^${sha}(-[0-9]+-[0-9]+)?$ ]]
  release="$root/releases/$id"
fi

previous=$(readlink -e "$root/current")
test -d "$previous/api"
configured_command=$(systemctl show "$service" --property=ExecStart --value)
if [[ "$configured_command" != *"$root/current/api/server/src/server.js"* ]]; then
  echo "当前 systemd 服务尚未使用 /srv/jayzou/current，请先核对生产服务配置。" >&2
  exit 1
fi
old_health=$(curl -fsS --max-time 5 "$health_url")
work=$(mktemp -d "$root/.deploy.XXXXXX")
switched=0

switch_to() {
  ln -sfn -- "$1" "$work/current.next" &&
    mv -Tf -- "$work/current.next" "$root/current"
}

finish() {
  local status=$?
  trap - EXIT
  if (( switched )); then
    echo "新版未通过检查，正在恢复 $previous" >&2
    if switch_to "$previous" &&
      systemctl reset-failed "$service" &&
      systemctl restart "$service" &&
      curl -fsS --max-time 5 --retry 5 --retry-connrefused "$health_url"; then
      echo
    else
      echo "回滚检查失败，请查看 journalctl -u $service -n 50。" >&2
      status=1
    fi
  fi
  rm -f -- "$root/.deploying" || true
  rm -rf -- "$work"
  exit "$status"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Only the actual, locked API switch is visible. Never fail a release for the desk.
touch "$root/.deploying" || true

if [[ ! -e "$release" ]]; then
  install -d -m 0755 "$work/release/api"
  chmod 0711 "$work"
  install -d -m 0700 -o jayzou "$work/npm-cache"
  tar --no-same-owner -xzf "$archive" -C "$work/release/api"
  chown -R jayzou: "$work/release/api"
  (
    cd "$work/release/api"
    runuser -u jayzou -- env PATH=/usr/local/bin:/usr/bin:/bin \
      npm ci --omit=dev --cache "$work/npm-cache"
  )
  chown -R root:root "$work/release"
  chmod -R a+rX,go-w "$work/release"
  mv -T -- "$work/release" "$release"
fi

runuser -u jayzou -- test -r "$release/api/server/src/server.js"
runuser -u jayzou -- test -r "$release/api/server/data/profile.json"
expected=$("$node" -p 'require(process.argv[1]).version' \
  "$release/api/server/data/knowledge.json")
check_health() {
  "$node" -e '
    const health = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const previous = JSON.parse(process.argv[2]);
    const wrongVersion = health.knowledgeVersion !== process.argv[1];
    const lostProvider = previous.provider === "bailian" && health.provider !== "bailian";
    const expectedId = process.env.JAYZOU_RELEASE;
    const wrongRelease = expectedId?.includes("-") && health.releaseId !== expectedId;
    if (health.status !== "ok" || wrongVersion || lostProvider || wrongRelease) {
      console.error("新版健康检查未通过：", health);
      process.exitCode = 1;
    } else {
      console.log(JSON.stringify(health));
    }
  ' "$expected" "$old_health"
}

check_ingress() {
  if [[ ${JAYZOU_CHECK_INGRESS:-0} == 1 ]]; then
    curl -fsS --noproxy '*' --resolve myapi.jayzou.me:443:127.0.0.1 \
      --max-time 5 --retry 3 https://myapi.jayzou.me/health | check_health
  fi
}

if [[ "$previous" == "$release" ]]; then
  echo '这个 SHA 已是 current，重新检查服务。'
  check_health <<< "$old_health"
  check_ingress
  exit
fi

if [[ -n ${JAYZOU_RELEASE:-} ]]; then
  "$node" /usr/local/sbin/deploy-jayzou-from-github.mjs --confirm "$JAYZOU_RELEASE"
fi
ln -s -- "$previous" "$work/previous.next"
mv -Tf -- "$work/previous.next" "$root/previous"

switched=1
switch_to "$release"
systemctl restart "$service"
curl -fsS --max-time 5 --retry 5 --retry-connrefused "$health_url" | check_health
check_ingress
switched=0
printf '已发布 %s\n上一版 %s\n' "$release" "$previous"
