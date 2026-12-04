#!/usr/bin/env bash
set -e

KEY_PATH="$HOME/Downloads/ssh-key-2026-11-16(1).key"
VM_HOST="ubuntu@144.24.127.21"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Syncing scheduler updates to Oracle Cloud VM..."
rsync -avz \
  --exclude 'node_modules' \
  --exclude 'auth_info_baileys' \
  -e "ssh -i \"$KEY_PATH\"" \
  "$DIR/" "$VM_HOST:~/manvish/whatsapp-scheduler/"

echo "🔄 Reloading bot with PM2 on the VM..."
ssh -i "$KEY_PATH" "$VM_HOST" 'pm2 restart manvish-bot --update-env 2>/dev/null || pm2 start ~/manvish/whatsapp-scheduler/scheduler.js --name "manvish-bot" && pm2 save'

echo ""
echo "✅ Deployed successfully! Current PM2 status:"
ssh -i "$KEY_PATH" "$VM_HOST" 'pm2 status'
