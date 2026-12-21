#!/usr/bin/env bash
set -euo pipefail
[[ $EUID = 0 ]] || exit 1
domain=vistoriasinspecar.com.br
file=/etc/nginx/conf.d/inspecar-web.conf
mode=${1:-}
[[ $mode == http || $mode == https ]] || { echo 'Use http para preparar a validação ou https depois do certificado.'; exit 1; }
systemctl is-active --quiet nginx
nginx -t
[[ -d /etc/nginx/conf.d ]]
curl -fsS -H "Host: $domain" http://127.0.0.1:3491/healthz | grep -q '"ready":true'
if [[ -e "$file" ]]; then
 grep -q 'INSPECAR-MANAGED' "$file" || { echo 'Virtual host de outro serviço'; exit 1; }
 if [[ "$mode" == http ]] && grep -q 'ssl_certificate' "$file"; then echo 'HTTPS já configurado'; exit 0; fi
elif nginx -T 2>/dev/null | grep -E 'server_name.*vistoriasinspecar[.]com[.]br' >/dev/null; then echo 'Já existe um virtual host para este domínio. Revise antes de prosseguir.'; exit 1; fi
cert=/etc/letsencrypt/live/$domain
if [[ $mode == https ]]; then
 test -s "$cert/privkey.pem"; test -s "$cert/fullchain.pem"
 for name in "$domain" "www.$domain"; do openssl x509 -in "$cert/fullchain.pem" -noout -checkhost "$name"|grep -q 'does match'; done
fi
backup=$(mktemp)
[[ ! -e "$file" ]] || cp "$file" "$backup"
install -d -m 755 /var/www/inspecar-acme/.well-known/acme-challenge
cat > "$file" <<'CONF'
# INSPECAR-MANAGED
server {
 listen 80;
 server_name vistoriasinspecar.com.br www.vistoriasinspecar.com.br;
 location ^~ /.well-known/acme-challenge/ { root /var/www/inspecar-acme; }
 location / { return 301 https://vistoriasinspecar.com.br$request_uri; }
}
CONF
if [[ $mode == https ]]; then
cat >> "$file" <<'CONF'
server {
 listen 443 ssl;
 server_name vistoriasinspecar.com.br www.vistoriasinspecar.com.br;
 ssl_certificate /etc/letsencrypt/live/vistoriasinspecar.com.br/fullchain.pem;
 ssl_certificate_key /etc/letsencrypt/live/vistoriasinspecar.com.br/privkey.pem;
 if ($host = www.vistoriasinspecar.com.br) { return 301 https://vistoriasinspecar.com.br$request_uri; }
 client_max_body_size 1024m;
 client_body_timeout 180s;
 location / {
  proxy_pass http://127.0.0.1:3491;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-Proto https;
  proxy_request_buffering off;
  proxy_read_timeout 180s;
 }
}
CONF
fi
if ! nginx -t || ! systemctl reload nginx; then
 if [[ -s "$backup" ]]; then cp "$backup" "$file"; else rm "$file"; fi
 nginx -t && systemctl reload nginx
 exit 1
fi
echo "Configuração $mode aplicada. Cópia da anterior em $backup"
