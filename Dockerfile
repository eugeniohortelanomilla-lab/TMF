# The Modern Fisher — PHP + Apache for Render (Docker Web Service)
# Render does NOT support PHP as a native runtime, only via Docker.
# This image serves the static files + api/index.php on Render's $PORT.
FROM php:8.2-apache

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates libzip-dev libonig-dev \
    && docker-php-ext-install pdo_mysql mbstring fileinfo zip \
    && a2enmod rewrite headers \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Allow larger uploads (video max 60MB, PDF 25MB in api/index.php)
RUN printf "upload_max_filesize = 64M\npost_max_size = 64M\nmemory_limit = 256M\n" > /usr/local/etc/php/conf.d/uploads.ini

WORKDIR /var/www/html
COPY . /var/www/html

# Uploads must be writable by Apache (photos / newsletters / videos)
RUN mkdir -p /var/www/html/uploads/photos /var/www/html/uploads/newsletters /var/www/html/uploads/videos \
    && chown -R www-data:www-data /var/www/html \
    && chmod -R 775 /var/www/html/uploads

# Render injects $PORT (default 10000). Apache listens on 80 by default,
# so rewrite ports.conf + vhost at container start and use $PORT.
EXPOSE 10000

CMD bash -c 'PORT=${PORT:-10000}; \
  sed -i "s/^Listen 80/Listen $PORT/" /etc/apache2/ports.conf; \
  sed -i "s/<VirtualHost \*:80>/<VirtualHost *:$PORT>/" /etc/apache2/sites-available/000-default.conf; \
  exec apache2-foreground'
