#!/bin/sh
# Updates the fetcher from GitHub: ./update.sh my-branch, or main when nothing is given, as every Monday.
# Only what runs inside the container is updated. If that cannot be built or does not work, the old one stays.
set -eu
cd "$(dirname "$0")"
branch=${1:-main}
# Not twice at the same time.
exec 9> .updating
flock -n 9 || { echo 'Another update is running.' >&2; exit 1; }

code=$(mktemp -d)
trap 'rm -rf "$code"; podman rmi blurt-fetcher:new > /dev/null 2>&1 || true' EXIT
git clone -q --depth 1 --branch "$branch" https://github.com/trifangrobert/blurt.git "$code"
echo "Building $branch, $(git -C "$code" log -1 --format='%h %s')"

# Every Monday everything is new, also yt-dlp and the system inside. A branch only needs its own code.
if [ $# = 0 ]; then set -- --pull --no-cache; else set --; fi
podman build "$@" -q -t blurt-fetcher:new "$code/src/fetcher"
if ! podman run --rm --read-only --tmpfs /tmp:size=64m --cap-drop all --security-opt no-new-privileges --pids-limit 100 --oom-score-adj 900 --init blurt-fetcher:new node /app/check.ts; then
  echo 'The new version does not work, so the old one stays.' >&2
  exit 1
fi

# A request that is not signed is refused, which shows that it is running.
answers() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    sleep 2
    [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:8787/clip)" = 401 ] && return 0
  done
  return 1
}
podman tag blurt-fetcher:latest blurt-fetcher:before 2> /dev/null || echo 'This is the first version here.'
podman tag blurt-fetcher:new blurt-fetcher:latest
if ! { systemctl --user restart blurt-fetcher && answers; }; then
  echo 'The new version does not start, so the old one is back.' >&2
  podman tag blurt-fetcher:before blurt-fetcher:latest
  systemctl --user restart blurt-fetcher
  exit 1
fi
podman image prune -f > /dev/null

# These run outside the container, so they are never changed without someone looking.
for f in run.sh update.sh blurt-fetcher.service blurt-fetcher-update.service blurt-fetcher-update.timer; do
  cmp -s "$f" "$code/src/fetcher/$f" || echo "Not updated, copy it yourself if you want it: $f"
done
echo "Done, the fetcher runs $branch."
