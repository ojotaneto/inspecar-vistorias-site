#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $EUID = 0 ]] || { echo 'Use sudo bash deploy/instalar.sh'; exit 1; }
for cmd in node openssl curl systemctl useradd runuser; do command -v "$cmd" >/dev/null || { echo "Falta $cmd"; exit 1; }; done
nodebin=$(readlink -f "$(command -v node)")
"$nodebin" -e 'if (parseInt(process.versions.node)<24) throw Error("Instale Node 24 ou superior sem substituir o runtime dos outros sites")'
root=/opt/inspecar-web
config=/etc/inspecar-web
unit=/etc/systemd/system/inspecar-web.service
if [[ -e $unit ]] && ! grep -q 'INSPECAR-MANAGED' "$unit"; then echo 'Já existe outro serviço com esse nome.'; exit 1; fi
if [[ ! -e $unit ]] && ss -ltnH | awk '{print $4}' | grep -q ':3491$'; then echo 'Porta 3491 ocupada'; exit 1; fi
if ! id -u inspecar-web >/dev/null 2>&1; then useradd --system --user-group --home-dir /var/lib/inspecar-web --shell /usr/sbin/nologin inspecar-web; fi
runuser -u inspecar-web -- "$nodebin" --version
install -d -m 755 "$root" "$root/releases"
install -d -m 700 "$config"
if [[ ! -f $config/site.env ]]; then
 (umask 077
 echo 'MODE=catalog
PUBLIC_ORIGIN=https://vistoriasinspecar.com.br
PORT=3491
DATA_DIR=/var/lib/inspecar-web
WOOVI_APP_ID=
INSPEC_API_TOKEN=' > "$config/site.env"
 printf 'ADMIN_PASSWORD=%s\n' "$(openssl rand -hex 20)" >> "$config/site.env")
fi
release=$(mktemp -d "$root/releases/build-XXXXXXXX")
chmod 755 "$release"
install -m 644 server.mjs inspec.mjs package.json "$release/"
install -d -m 755 "$release/public"
install -m 644 public/* "$release/public/"
runuser -u inspecar-web -- "$nodebin" --check "$release/server.mjs"
previous=$(readlink -f "$root/current" || true)
if [[ -f $unit ]]; then cp "$unit" "$config/unit.previous"; fi
cat > "$unit" <<UNIT
# INSPECAR-MANAGED
[Unit]
Description=INSPECAR Vistorias
After=network-online.target
[Service]
Type=simple
User=inspecar-web
Group=inspecar-web
WorkingDirectory=$root/current
EnvironmentFile=$config/site.env
ExecStart=$nodebin $root/current/server.mjs
Restart=on-failure
RestartSec=5
UMask=0077
StateDirectory=inspecar-web
StateDirectoryMode=0700
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
NoNewPrivileges=true
[Install]
WantedBy=multi-user.target
UNIT
if [[ "$previous" == "$root/releases/"* ]]; then ln -sfn "$previous" "$root/previous"; fi
ln -sfn "$release" "$root/current"
systemctl daemon-reload
systemctl restart inspecar-web || true
for i in {1..15}; do
 if systemctl is-active --quiet inspecar-web && curl --max-time 2 -fsS -H 'Host: vistoriasinspecar.com.br' http://127.0.0.1:3491/healthz 2>/dev/null | grep -q '"ready":true'; then
 systemctl enable inspecar-web
 echo 'Aplicação verificada em loopback. DNS e Nginx ainda não foram alterados.'
 exit 0
 fi
 sleep 1
done
systemctl stop inspecar-web
if [[ "$previous" == "$root/releases/"* ]]; then
 ln -sfn "$previous" "$root/current"; cp "$config/unit.previous" "$unit"; systemctl daemon-reload; systemctl restart inspecar-web
fi
echo 'Falha no teste. Confira journalctl -u inspecar-web.'; exit 1
