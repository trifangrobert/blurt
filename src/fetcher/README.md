# Fetcher

Gets the sound for YouTube and TikTok links. YouTube refuses most requests from data centers, so this runs on a
computer at home and the site asks it. It only takes a YouTube video id and two times, or a TikTok post's number or short code, signed with a shared key.

On a Debian computer with Podman and Tailscale, with this folder at `~/Projects/blurt-fetcher`:

```sh
(umask 077; echo "FETCHER_SECRET=$(openssl rand -hex 32)" > secret.env)
podman build -t blurt-fetcher .
mkdir -p ~/.config/systemd/user && cp blurt-fetcher* ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now blurt-fetcher blurt-fetcher-update.timer
sudo loginctl enable-linger "$USER"   # also without anyone signed in
sudo tailscale funnel --bg 8787       # a public address, no changes on the router
```

Then give the site `FETCHER_URL` (the address Funnel printed) and the same `FETCHER_SECRET`.

- What it is doing: `journalctl --user -u blurt-fetcher -f`
- A newer yt-dlp now instead of on Monday: `systemctl --user start blurt-fetcher-update`
- Off: `sudo tailscale funnel --https=443 off && systemctl --user disable --now blurt-fetcher blurt-fetcher-update.timer`
- Gone: also `podman rmi blurt-fetcher` and delete this folder and `~/.config/systemd/user/blurt-fetcher*`
