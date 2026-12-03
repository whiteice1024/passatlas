#!/usr/bin/env bash
#
# Publish the site: push the current branch, then dispatch the Pages workflow.
#
# Why this exists: this repository is a fork, and push events do not trigger
# Actions here (every historical run is a manual workflow_dispatch). The
# deploy workflow therefore never fires on its own, and a push alone does not
# update the live site. This script does both steps and waits for the result.
#
# Usage:
#   bash scripts/publish.sh            # publish the current branch
#   bash scripts/publish.sh --no-wait  # dispatch and return immediately
#
# Assumes: gh CLI installed and authenticated with write access to the repo.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

WORKFLOW="Publish GitHub Pages branch"
WAIT=1
[[ "${1:-}" == "--no-wait" ]] && WAIT=0

if ! command -v gh >/dev/null 2>&1; then
  echo "error: gh CLI 未安装（https://cli.github.com）" >&2
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "error: gh 未登录，先运行 gh auth login" >&2
  exit 1
fi

branch="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$branch" == "HEAD" ]]; then
  echo "error: detached HEAD，无法确定要发布的提交" >&2
  exit 1
fi

repo="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "warn: 工作区有未提交改动，发布的是已提交的内容："
  git status --short
fi

echo "→ push origin/$branch"
git push -u origin "$branch"

# 记录 dispatch 前最近一次 run，之后用它判断哪一次是这次触发的。
prev_run="$(gh run list --workflow "$WORKFLOW" --branch "$branch" --limit 1 --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null || true)"

echo "→ dispatch: $WORKFLOW @ $branch"
gh workflow run "$WORKFLOW" --ref "$branch"

if [[ "$WAIT" == "0" ]]; then
  echo "已触发，到 https://github.com/$repo/actions 查看进度"
  exit 0
fi

run_id=""
for _ in $(seq 1 20); do
  sleep 3
  run_id="$(gh run list --workflow "$WORKFLOW" --branch "$branch" --limit 1 --json databaseId --jq '.[0].databaseId // empty' 2>/dev/null || true)"
  if [[ -n "$run_id" && "$run_id" != "$prev_run" ]]; then
    break
  fi
  run_id=""
done

if [[ -z "$run_id" ]]; then
  echo "error: 没有等到新的 workflow run，请到 https://github.com/$repo/actions 确认" >&2
  exit 1
fi

echo "→ run: https://github.com/$repo/actions/runs/$run_id"
set +e
gh run watch "$run_id" --exit-status --interval 5 >/dev/null
watch_status=$?
set -e

conclusion="$(gh run view "$run_id" --json conclusion --jq .conclusion)"
echo "→ 部署结果：$conclusion"
if [[ "$watch_status" -ne 0 || "$conclusion" != "success" ]]; then
  echo "error: 部署失败，日志见 https://github.com/$repo/actions/runs/$run_id" >&2
  exit 1
fi

site="$(gh api "repos/$repo/pages" --jq .html_url 2>/dev/null || true)"
echo "→ 已上线：${site:-https://github.com/$repo/pages}"
