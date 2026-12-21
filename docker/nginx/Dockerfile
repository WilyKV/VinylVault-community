FROM nginx:alpine@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8

# Remove default config
RUN rm /etc/nginx/conf.d/default.conf

# Copy custom config
COPY default.conf /etc/nginx/conf.d/default.conf

# Create required directories
RUN mkdir -p /var/www/html/backend/public \
    && mkdir -p /var/www/html/frontend

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
