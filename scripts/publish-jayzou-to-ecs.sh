#!/usr/bin/env bash
set -euo pipefail

: "${ECS_REGION:?}" "${ECS_INSTANCE_ID:?}" "${ECS_COMMAND_ID:?}" "${ECS_RELEASE_BUCKET:?}"
archive=$1
request="$GITHUB_RUN_ID.$GITHUB_RUN_ATTEMPT"
prefix="oss://$ECS_RELEASE_BUCKET/jayzou-api"
oss=(ossutil --mode StsToken --region "$ECS_REGION")
digest=$(sha256sum "$archive" | cut -d ' ' -f 1)

"${oss[@]}" cp "$archive" "$prefix/releases/$GITHUB_SHA/$digest/api-$GITHUB_SHA.tar.gz" --force
head=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/main" --jq '.object.sha')
if [[ "$head" != "$GITHUB_SHA" ]]; then
  echo 'main advanced during upload. No release request was submitted.'
  exit 0
fi

manifest=$(mktemp)
trap 'rm -f -- "$manifest"' EXIT
printf '%s %s %s\n' "$GITHUB_SHA" "$digest" "$request" > "$manifest"
"${oss[@]}" cp "$manifest" "$prefix/main.txt" --force

invocation=$(aliyun ecs InvokeCommand --region "$ECS_REGION" --RegionId "$ECS_REGION" \
  --InstanceId.1 "$ECS_INSTANCE_ID" --CommandId "$ECS_COMMAND_ID" --RepeatMode Once \
  --ClientToken "jayzou-$request" | jq -er '.InvokeId')
printf 'Cloud Assistant execution: %s\n' "$invocation"

deadline=$((SECONDS + 960))
while ((SECONDS < deadline)); do
  if result=$(aliyun ecs DescribeInvocationResults --region "$ECS_REGION" \
    --RegionId "$ECS_REGION" --InvokeId "$invocation"); then
    record=$(jq -c --arg id "$ECS_INSTANCE_ID" \
      '.Invocation.InvocationResults.InvocationResult // [] | map(select(.InstanceId == $id)) | first // empty' <<< "$result")
    state=$(jq -r '.InvocationStatus // empty' <<< "$record")
    case "$state" in
      ''|Pending|Running|Stopping) ;;
      *)
        output=$(jq -r '.Output // empty' <<< "$record" | base64 --decode)
        printf '%s\n' "$output" | sed 's/^/ECS | /'
        if [[ "$state" == Success && $(jq -r '.ExitCode' <<< "$record") == 0 ]] &&
          grep -Fxq "JAYZOU_DEPLOYED=$GITHUB_SHA:$request" <<< "$output"; then
          exit 0
        fi
        jq -c '{InvocationStatus, ExitCode, ErrorCode, ErrorInfo}' <<< "$record" >&2
        exit 1
        ;;
    esac
  fi
  sleep 10
done

printf 'Timed out waiting for Cloud Assistant execution %s. Check the ECS execution result before retrying.\n' "$invocation" >&2
exit 1
