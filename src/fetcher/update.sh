#!/bin/sh
# Once a week: the newest yt-dlp. If it cannot be built or does not run, the old one stays.
set -e
cd "$(dirname "$0")"
podman build --pull --no-cache -q -t blurt-fetcher:new .
podman run --rm --read-only --tmpfs /tmp:size=64m --cap-drop all blurt-fetcher:new yt-dlp --version
podman tag blurt-fetcher:new blurt-fetcher:latest
# Only takes this name away. "podman untag" would take them all.
podman rmi blurt-fetcher:new
systemctl --user restart blurt-fetcher
podman image prune -f
