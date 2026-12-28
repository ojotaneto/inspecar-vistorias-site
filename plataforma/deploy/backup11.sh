#!/bin/bash
set -Eeuo pipefail
umask 077
exec 8>/run/inspecar-pg11-backup.lock
flock -n 8 || exit 1
conf=/etc/inspecar-pg11
export RESTIC_REPOSITORY=/var/backups/inspecar-media11 RESTIC_PASSWORD_FILE=$conf/restic.key
media=/var/lib/inspecar-web/pg11/real
pgbr(){ runuser -u postgres -- /usr/bin/pgbackrest --config="$conf/backrest.conf" --stanza=inspecar "$@"; }
[[ -d "$media" && -s "$RESTIC_PASSWORD_FILE" ]] || exit 1
kind=diff
if [[ ${1:-} == first || $(date +%u) == 7 ]];then kind=full;fi
# O checkpoint precede o snapshot dos arquivos. Versões anteriores são retidas.
pgbr check
pgbr --type="$kind" backup
restic backup --quiet --exclude='*.part' --exclude='.maintenance' "$media"
restic forget --quiet --keep-daily 21 --keep-weekly 4
if [[ $kind == full ]];then
 restic check --quiet
 if [[ ${1:-} != first ]];then restic prune --quiet;fi
fi
pgbr info
for disk in /var/lib/inspecar-pg11 /var/lib/inspecar-web /var/backups;do
 used=$(df -P "$disk" | awk 'END{print $5+0}')
 if (( used >= 85 ));then echo "ALERTA de disco: $disk $used%" >&2;fi
done
