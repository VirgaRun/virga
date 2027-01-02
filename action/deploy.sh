#!/usr/bin/env bash
# Runs the Virga CLI for the "Deploy to Virga" action. Everything it needs
# arrives in environment variables; see action.yml.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

node_major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [ "$node_major" -lt 20 ]; then
  echo "::error::Deploy to Virga needs Node.js 20 or newer. Add actions/setup-node before this step."
  exit 1
fi

production=false
case "${INPUT_PRODUCTION:-auto}" in
  true) production=true ;;
  false) ;;
  auto)
    if [ "${GITHUB_EVENT_NAME:-}" = "push" ] && [ -n "${DEFAULT_BRANCH:-}" ] && [ "${GITHUB_REF_NAME:-}" = "$DEFAULT_BRANCH" ]; then
      production=true
    fi
    ;;
  *)
    echo "::error::production must be \"true\", \"false\" or \"auto\"."
    exit 1
    ;;
esac

# "env-pull": write the project's variables to a file for the build, and stop.
if [ "${INPUT_COMMAND:-deploy}" = "env-pull" ]; then
  environment="${INPUT_ENVIRONMENT:-auto}"
  if [ "$environment" = "auto" ]; then
    environment=preview
    if [ "$production" = true ]; then environment=production; fi
  fi
  args=(env pull "${INPUT_ENV_FILE:-.env.local}" --environment "$environment" --yes)
  if [ -n "${INPUT_PROJECT:-}" ]; then args+=(--project "$INPUT_PROJECT"); fi
  node "$here/dist/virga.js" "${args[@]}"
  exit 0
fi
if [ "${INPUT_COMMAND:-deploy}" != "deploy" ]; then
  echo "::error::command must be \"deploy\" or \"env-pull\"."
  exit 1
fi

args=(deploy)
if [ -n "${INPUT_DIRECTORY:-}" ]; then args+=("$INPUT_DIRECTORY"); fi
if [ -n "${INPUT_PROJECT:-}" ]; then args+=(--project "$INPUT_PROJECT"); fi
if [ "$production" = true ]; then args+=(--prod); fi

url="$(node "$here/dist/virga.js" "${args[@]}")"

kind="Preview"
if [ "$production" = true ]; then kind="Production"; fi

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  {
    echo "url=$url"
    echo "production=$production"
  } >>"$GITHUB_OUTPUT"
fi
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  echo "**Virga $kind deployment:** $url" >>"$GITHUB_STEP_SUMMARY"
fi

# Record a GitHub deployment with its address, so the pull request and the
# repository page show where the commit is running.
commit="${VIRGA_GIT_SHA:-${GITHUB_SHA:-}}"
if [ "${INPUT_GITHUB_DEPLOYMENT:-true}" = "true" ] && [ -n "${GH_TOKEN:-}" ] && [ -n "$commit" ] && [ -n "${GITHUB_REPOSITORY:-}" ]; then
  environment="$kind"
  if [ -n "${INPUT_PROJECT:-}" ]; then environment="$kind – ${INPUT_PROJECT}"; fi
  record() {
    local id
    id="$(gh api --method POST "repos/$GITHUB_REPOSITORY/deployments" \
      -f ref="$commit" -f environment="$environment" -f description="Deployed to Virga" \
      -F auto_merge=false -F transient_environment="$([ "$production" = true ] && echo false || echo true)" \
      -F production_environment="$production" -f 'required_contexts[]' --jq .id)"
    gh api --method POST "repos/$GITHUB_REPOSITORY/deployments/$id/statuses" \
      -f state=success -f environment_url="$url" -F auto_inactive=true >/dev/null
  }
  record 2>/dev/null || echo "::notice::Deployed. To show it on GitHub as a deployment, give the job \"deployments: write\", or set github-deployment to false."
fi

# One comment per project on the pull request, updated on every push.
if [ "${INPUT_COMMENT:-true}" = "true" ] && [ -n "${PR_NUMBER:-}" ]; then
  marker="<!-- virga-deployment:${INPUT_PROJECT:-default} -->"
  body="$(printf '%s\n**Virga %s deployment is ready**\n\n%s\n\nCommit `%s`' "$marker" "$kind" "$url" "${commit:0:7}")"
  comments="repos/$GITHUB_REPOSITORY/issues/$PR_NUMBER/comments"
  post() {
    local existing
    existing="$(gh api "$comments" --paginate | jq -r --arg m "$marker" '.[] | select(.body | startswith($m)) | .id' | head -n 1)"
    if [ -n "$existing" ]; then
      gh api --method PATCH "repos/$GITHUB_REPOSITORY/issues/comments/$existing" -f body="$body" >/dev/null
    else
      gh api --method POST "$comments" -f body="$body" >/dev/null
    fi
  }
  # A pull request from a fork gets a read-only token. The deploy still counts.
  post || echo "::warning::Deployed, but could not comment on the pull request. The job needs \"pull-requests: write\"."
fi

echo "$url"
