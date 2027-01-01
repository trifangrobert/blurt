# Fetcher

Gets the sound for YouTube, TikTok and Instagram links. YouTube refuses most requests from data centers, so this runs on a
computer at home and the site asks it. It only takes a YouTube video id and two times, a TikTok post's number or short code, or a
reel's code, signed with a shared key.

On a Debian computer with Git, Podman and Tailscale, with these files at `~/Projects/blurt-fetcher`: `run.sh`,
`update.sh` and the three `blurt-fetcher` ones for systemd. The rest comes from GitHub.

```sh
(umask 077; echo "FETCHER_SECRET=$(openssl rand -hex 32)" > secret.env)
mkdir -p ~/.config/systemd/user && cp blurt-fetcher* ~/.config/systemd/user/
systemctl --user daemon-reload
./update.sh
systemctl --user enable blurt-fetcher && systemctl --user enable --now blurt-fetcher-update.timer
sudo loginctl enable-linger "$USER"   # also without anyone signed in
sudo tailscale funnel --bg 8787       # a public address, no changes on the router
```

Then give the site `FETCHER_URL` (the address Funnel printed) and the same `FETCHER_SECRET`.

- What it is doing: `journalctl --user -u blurt-fetcher -f`
- The newest code and yt-dlp now instead of on Monday: `./update.sh`
- The code of a branch, before merging it: `./update.sh my-branch`. On Monday it goes back to `main`.
- Back to the version before: `podman tag blurt-fetcher:before blurt-fetcher:latest && systemctl --user restart blurt-fetcher`
- Off: `sudo tailscale funnel --https=443 off && systemctl --user disable --now blurt-fetcher blurt-fetcher-update.timer`
- Gone: also `podman rmi blurt-fetcher blurt-fetcher:before` and delete this folder and `~/.config/systemd/user/blurt-fetcher*`
