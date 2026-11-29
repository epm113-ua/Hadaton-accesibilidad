#!/bin/sh
# Copia la web compilada dentro de la app de iPhone (la misma que usa la app Android).
# Antes: cd web && npm ci && npm run build
set -e
cd "$(dirname "$0")"
rm -rf SabadellTeGuia/web
mkdir -p SabadellTeGuia/web/demo
cp -R ../web/dist SabadellTeGuia/web/dist
cp ../web/demo/*.html ../web/demo/*.css SabadellTeGuia/web/demo/
echo "Web copiada en ios/SabadellTeGuia/web"
