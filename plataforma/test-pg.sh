#!/bin/bash
set -eu
test -z "${PUBLIC_ORIGIN:-}"
for t in ${TESTS:-test test-contracts test-google-only test-digital};do
 db=inspecar_test_$(openssl rand -hex 8)
 createdb "$db"
 trap 'dropdb --force "$db"' EXIT
 PGDATABASE="$db" node "$t.mjs"
 dropdb --force "$db"
 trap - EXIT
done
node test-vault.mjs
