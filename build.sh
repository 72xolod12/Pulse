#!/bin/bash
# Собирает один автономный index.html из файлов в src/
cd "$(dirname "$0")"
{
  echo '<!doctype html><html lang="ru"><head><meta charset="utf-8">'
  echo '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  echo '<meta name="description" content="Рентген прибыли: показывает, сколько прибыли утекает из малого бизнеса каждый месяц, и даёт план на 14 дней.">'
  echo '<style>body{margin:0}[hidden]{display:none!important}img{max-width:100%}</style>'
  grep -v 'name="claude:' src/head.html
  cat src/styles.html
  echo '</head><body>'
  cat src/body.html
  echo '<script>'; cat src/core.js; echo '</script>'
  echo '<script>'; cat src/ui.js; echo '</script>'
  echo '</body></html>'
} > index.html
echo "index.html: $(wc -c < index.html) байт"
