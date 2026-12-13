#!/bin/sh
# Starts the container. It sees none of the machine's files, cannot change its own, and keeps sounds
# in memory only. When memory runs out, the system stops this before anything else.
cd "$(dirname "$0")" || exit 1
exec podman run --rm --replace --name blurt-fetcher --env-file secret.env -p 127.0.0.1:8787:8787 \
  --read-only --tmpfs /tmp:size=64m --cap-drop all --security-opt no-new-privileges --pids-limit 100 --oom-score-adj 800 --init \
  --log-driver none localhost/blurt-fetcher
