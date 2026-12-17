#!/usr/bin/env bash
set -euo pipefail
umask 077

root=/srv/jayzou
# Root-owned local configuration, separate from application and release files.
source /etc/jayzou/deploy-oss.env
: "${OSS_BUCKET:?}" "${OSS_REGION:?}" "${OSS_ECS_ROLE:?}"

# Keep reading the request, downloading and deploying in one instance-side lock.
exec 9>"$root/.cloud-release.lock"
flock -w 60 9
work=$(mktemp -d "$root/.cloud-release.XXXXXX")
trap 'rm -rf -- "$work"' EXIT

oss=(/usr/local/bin/ossutil --mode EcsRamRole --ecs-role-name "$OSS_ECS_ROLE"
  --region "$OSS_REGION" --endpoint "https://oss-$OSS_REGION-internal.aliyuncs.com")
prefix="oss://$OSS_BUCKET/jayzou-api"

"${oss[@]}" cp "$prefix/main.txt" "$work/request" --force
read -r sha digest request extra < "$work/request"
if [[ ! "$sha" =~ ^[0-9a-f]{40}$ || ! "$digest" =~ ^[0-9a-f]{64}$ ||
  ! "$request" =~ ^[0-9]+\.[0-9]+$ || -n "$extra" ]]; then
  echo '无效的发布请求。' >&2
  exit 1
fi

archive="api-$sha.tar.gz"
"${oss[@]}" cp "$prefix/releases/$sha/$digest/$archive" "$work/$archive" --force
(cd "$work" && printf '%s  %s\n' "$digest" "$archive" | sha256sum -c -)

JAYZOU_CHECK_INGRESS=1 timeout --signal=TERM 11m \
  /usr/local/sbin/deploy-jayzou-api "$work/$archive"
printf 'JAYZOU_DEPLOYED=%s:%s\n' "$sha" "$request"
