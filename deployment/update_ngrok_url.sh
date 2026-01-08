#!/bin/bash
# Script to update the ngrok URL in nginx configuration
# Usage: ./update_ngrok_url.sh <ngrok-url>
# Example: ./update_ngrok_url.sh https://abc123.ngrok.io

if [ -z "$1" ]; then
    echo "Error: ngrok URL required"
    echo "Usage: ./update_ngrok_url.sh <ngrok-url>"
    echo "Example: ./update_ngrok_url.sh https://abc123.ngrok.io"
    exit 1
fi

NGROK_URL="$1"
CONFIG_FILE="/etc/nginx/sites-available/fathomtheabyss_xyz"

# Remove trailing slash if present
NGROK_URL="${NGROK_URL%/}"

# Extract hostname from URL for SNI (e.g., https://abc123.ngrok.io -> abc123.ngrok.io)
NGROK_HOST=$(echo "$NGROK_URL" | sed -E 's|^https?://||' | sed 's|/.*||')

# Check if config file exists
if [ ! -f "$CONFIG_FILE" ]; then
    echo "Error: Config file not found: $CONFIG_FILE"
    exit 1
fi

# Backup the config file
cp "$CONFIG_FILE" "$CONFIG_FILE.backup"

# Replace the placeholder with the actual ngrok URL
# Handle both http and https ngrok URLs
sed -i "s|http://NGROK_URL_PLACEHOLDER|$NGROK_URL|g" "$CONFIG_FILE"
sed -i "s|https://NGROK_URL_PLACEHOLDER|$NGROK_URL|g" "$CONFIG_FILE"

# Replace the hostname placeholder for SNI
sed -i "s|NGROK_HOST_PLACEHOLDER|$NGROK_HOST|g" "$CONFIG_FILE"

# Test nginx configuration
if nginx -t; then
    echo "Nginx configuration is valid. Reloading nginx..."
    systemctl reload nginx
    echo "Nginx reloaded successfully. Proxy now points to: $NGROK_URL"
else
    echo "Error: Nginx configuration test failed. Restoring backup..."
    cp "$CONFIG_FILE.backup" "$CONFIG_FILE"
    exit 1
fi

