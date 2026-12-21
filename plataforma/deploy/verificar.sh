#!/usr/bin/env bash
set -eu
echo "Servidor $(hostname)"
cat /etc/os-release | grep '^PRETTY_NAME='
node --version || true
for s in nginx apache2 caddy traefik docker inspecar-web; do printf '%s ' "$s"; systemctl is-active "$s" || true; done
ss -ltnp | grep -E ':(80|443|3491) ' || true
command -v certbot || true
df -h /opt
for d in vistoriasinspecar.com.br www.vistoriasinspecar.com.br; do
 echo "$d"; getent ahosts "$d" | awk '{print $1}' | sort -u
done
