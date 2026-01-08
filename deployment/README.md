# Fathom Development Streaming Setup

This directory contains scripts and configurations to stream your local development environment through `fathomtheabyss.xyz` using ngrok and nginx reverse proxy.

## Architecture

```
Local Dev (localhost:3000)
    ↓
Ngrok Tunnel (https://abc123.ngrok.io)
    ↓
Server Nginx Reverse Proxy
    ↓
fathomtheabyss.xyz (public domain)
```

## Prerequisites

1. **Domain DNS**: `fathomtheabyss.xyz` must point to your server IP
2. **SSH Access**: You can SSH to the server (root@fathomtheabyss.xyz, root@bronkle.xyz, or root@bushleague.xyz)
3. **Ngrok**: Installed locally (`choco install ngrok` or download from ngrok.com)
4. **Server**: Nginx installed and running

## Initial Setup (One-Time)

### Step 1: Set up the domain on the server

Run the setup script to configure nginx:

```powershell
cd deployment
.\setup_fathomtheabyss.ps1
```

This script will:
- Copy nginx configuration to `/etc/nginx/sites-available/fathomtheabyss_xyz`
- Enable the site
- Install the ngrok URL update script
- Test and reload nginx

### Step 2: Verify DNS

Make sure `fathomtheabyss.xyz` DNS A record points to your server IP:
```bash
nslookup fathomtheabyss.xyz
```

### Step 3: (Optional) Set up SSL

After DNS is working, get an SSL certificate:

```bash
ssh root@fathomtheabyss.xyz "certbot --nginx -d fathomtheabyss.xyz -d www.fathomtheabyss.xyz"
```

Then uncomment the HTTPS server block in `/etc/nginx/sites-available/fathomtheabyss_xyz` on the server.

## Daily Development Workflow

### Option A: Automated Script (Recommended)

Use the all-in-one script that starts everything:

```powershell
.\deployment\start-dev-with-ngrok.ps1
```

This script:
1. Starts Next.js dev server (`npm run dev`)
2. Starts ngrok tunnel
3. Automatically updates server nginx config with ngrok URL
4. Keeps everything running until you press Ctrl+C

### Option B: Manual Steps

1. **Start Next.js dev server:**
   ```powershell
   npm run dev
   ```

2. **Start ngrok in a separate terminal:**
   ```powershell
   ngrok http 3000
   ```

3. **Copy the ngrok HTTPS URL** (e.g., `https://abc123.ngrok.io`)

4. **Update server configuration:**
   ```powershell
   ssh root@fathomtheabyss.xyz "/usr/local/bin/update_ngrok_url.sh https://abc123.ngrok.io"
   ```

   Or if that doesn't work, try:
   ```powershell
   ssh root@bronkle.xyz "/usr/local/bin/update_ngrok_url.sh https://abc123.ngrok.io"
   ```

## How It Works

1. **Local Development**: Next.js runs on `localhost:3000`
2. **Ngrok Tunnel**: Creates a public HTTPS URL that tunnels to your localhost
3. **Server Proxy**: Nginx on your server proxies `fathomtheabyss.xyz` → ngrok URL
4. **Public Access**: Visitors go to `fathomtheabyss.xyz` and see your local dev environment

## Important Notes

- **Ngrok Free Tier**: URLs change every time you restart ngrok. You'll need to update the server config each time.
- **Ngrok Paid Tier**: Static domains available, URLs don't change.
- **Server Must Be Running**: Your local machine must be running for the site to work.
- **Backend**: If your backend runs separately, you may need to tunnel it as well or ensure it's accessible from the ngrok URL.

## Troubleshooting

### Can't connect to server via SSH

Try alternative hosts:
- `root@bronkle.xyz`
- `root@bushleague.xyz`

The scripts will automatically try these if the primary host fails.

### Ngrok URL not updating

Manually update:
```bash
ssh root@fathomtheabyss.xyz "/usr/local/bin/update_ngrok_url.sh <your-ngrok-url>"
```

### Nginx configuration errors

Test nginx config on server:
```bash
ssh root@fathomtheabyss.xyz "nginx -t"
```

View nginx error logs:
```bash
ssh root@fathomtheabyss.xyz "tail -f /var/log/nginx/error.log"
```

### Port already in use

If port 3000 is in use, either:
- Stop the existing process
- Change Next.js port: `PORT=3001 npm run dev` (and update ngrok: `ngrok http 3001`)

## Files

- `fathomtheabyss_xyz.conf` - Nginx configuration for the domain
- `update_ngrok_url.sh` - Server script to update ngrok URL in nginx config
- `setup_fathomtheabyss.ps1` - Initial server setup script
- `start-dev-with-ngrok.ps1` - Automated development workflow script

