#!/bin/bash
# boot.sh   the first process of the daily retro. It clones or pulls lopecode-dev and hands over to the checkout's
# tools/cloud-brain/retro/run.sh. It is the one file that does not come from the checkout:
# - on the loop machine (cloudbrain), the owner places a copy at /data/retro/boot.sh, and drain2.ts runs it as the user
#   retro in its box (cloud-brain-dev roles/retro.md), with RETRO_NOW=1, RETRO_DATA=/data/retro and HOME=/data/retro/root;
# - on the Fly app cloudbrain-retro, `--file-local` wrote it at create (machine.sh beside this file), with neither set.
# RETRO_DATA (default /data) holds the checkout, the run's logs and the last day; HOME (default /root) holds the secrets:
# .ssh/lopecode-dev.key, lopebooks.key, lopecode-plugin.key and lopecode.key, the four deploy keys. The ssh aliases
# github-<repo> are written here into $HOME/.ssh/config, and git uses that file alone (GIT_SSH_COMMAND), not the image's.
[ -n "$RETRO_DATA" ] || HOME=/root; export HOME
D="${RETRO_DATA:-/data}"
# Fly's schedules have no time of day, so the machine boots hourly and runs once a day from 03:00 Paris time, the owner's
# choice of 2026-10-23 ("a chance of unblocking the night shift"); the window to 08:59 covers a boot that drifts past an hour.
H=$(TZ=Europe/Paris date +%-H); DAY=$(TZ=Europe/Paris date +%F)
if [ -z "$RETRO_NOW" ]; then
  { [ "$H" -ge 3 ] && [ "$H" -le 8 ] && [ "$(cat "$D/retro-last-day" 2>/dev/null)" != "$DAY" ]; } || { echo "boot.sh: $DAY ${H}h Paris, not the retro's hour"; exit 0; }
fi
echo "$DAY" > "$D/retro-last-day"
# this script's and run.sh's lines also go to a file of the retro's: the drain's log of the run is root's (0700), so the cause of the
# failed runs of 12-10 and 12-17 (exit 1 at the fetch, 0 s and 781 s) was not readable by the next retro (retro 2026-12-18)
mkdir -p "$D/retro-logs" && exec > >(tee -a "$D/retro-logs/boot-$(date -u +%F).log") 2>&1
echo "boot.sh $(date -u +%FT%TZ): up $(cut -d' ' -f1 /proc/uptime) s"
mkdir -p "$HOME/.ssh" && chmod 700 "$HOME/.ssh"
for k in "$HOME"/.ssh/*.key; do [ -f "$k" ] && chmod 600 "$k"; done
: > "$HOME/.ssh/config"
for r in lopecode-dev lopebooks lopecode-plugin lopecode; do
  printf 'Host github-%s\n  HostName github.com\n  User git\n  IdentityFile %s/.ssh/%s.key\n  IdentitiesOnly yes\n\n' "$r" "$HOME" "$r" >> "$HOME/.ssh/config"
done
chmod 600 "$HOME/.ssh/config"
# a bound on connect and on a silent connection: ssh has none of its own (the 12-17 fetch failed after 781 s)
export GIT_SSH_COMMAND="ssh -F $HOME/.ssh/config -o ConnectTimeout=30 -o ServerAliveInterval=15 -o ServerAliveCountMax=4"
# retry CMD…: 6 tries, 30 to 150 s apart. The machine boots about 02:01 and the run starts a minute later; on 12-10 the fetch
# found "Network is unreachable" at once (#69264).
retry() { local n=1; until timeout 900 "$@"; do [ $n -ge 6 ] && return 1; echo "boot.sh $(date -u +%TZ): try $n of: $* failed; again in $((n * 30)) s"; sleep $((n * 30)); n=$((n + 1)); done; }
C="$D/lopecode-dev"
# A partial clone: blobs are fetched when a checkout or a read needs them (R12 of retro-on-loop-machine). Sparse: scratch/ and
# data/ are 1.26 GB of the 1.5 GB checkout (2026-11-30) and no tool of the retro's reads them.
[ -d "$C/.git" ] || { retry git clone -q --no-checkout --filter=blob:none git@github-lopecode-dev:tomlarkworthy/lopecode-dev.git "$C"; } || { echo "boot.sh: clone failed"; rm -rf "$C"; exit 1; }
[ -z "$RETRO_DATA" ] || git -C "$C" sparse-checkout set --no-cone '/*' '!/scratch/' '!/data/' || { echo "boot.sh: sparse-checkout failed"; exit 1; }
git -C "$C" rebase --abort 2>/dev/null
retry git -C "$C" fetch -q origin main || { echo "boot.sh: fetch failed 6 times"; exit 1; }
# commits a past run did not push are kept on a branch before main is reset
[ -n "$(git -C "$C" log --oneline origin/main..HEAD 2>/dev/null)" ] && git -C "$C" push -q origin "HEAD:refs/heads/retro/unpushed-$(date -u +%Y%m%dT%H%M)"
git -C "$C" checkout -q -f main && git -C "$C" reset -q --hard origin/main || { echo "boot.sh: reset failed"; exit 1; }
exec bash "$C/tools/cloud-brain/retro/run.sh"
