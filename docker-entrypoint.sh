#!/bin/bash
set -e

PORT="${PORT:-10000}"
UPLOADS_DIR="${UPLOADS_DIR:-/var/data/uploads}"

case "$UPLOADS_DIR" in
  /*) ;;
  *) echo "UPLOADS_DIR must be an absolute path." >&2; exit 1 ;;
esac

case "$UPLOADS_DIR" in
  /var/www/html|/var/www/html/*)
    echo "UPLOADS_DIR must be outside the website directory." >&2
    exit 1
    ;;
esac

mkdir -p "$UPLOADS_DIR/photos" "$UPLOADS_DIR/newsletters" "$UPLOADS_DIR/videos"

if [ ! -L /var/www/html/uploads ]; then
  cp -an /var/www/html/uploads/. "$UPLOADS_DIR"/
  rm -rf /var/www/html/uploads
  ln -s "$UPLOADS_DIR" /var/www/html/uploads
fi

chown www-data:www-data "$UPLOADS_DIR" "$UPLOADS_DIR/photos" "$UPLOADS_DIR/newsletters" "$UPLOADS_DIR/videos"
chmod 775 "$UPLOADS_DIR" "$UPLOADS_DIR/photos" "$UPLOADS_DIR/newsletters" "$UPLOADS_DIR/videos"

sed -i "s/^Listen 80/Listen $PORT/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:$PORT>/" /etc/apache2/sites-available/000-default.conf

exec apache2-foreground
