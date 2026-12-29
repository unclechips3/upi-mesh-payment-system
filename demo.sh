#!/bin/bash
set -eu
read -rp "Login email [rishit@example.com]: " DEMO_EMAIL
DEMO_EMAIL=${DEMO_EMAIL:-rishit@example.com}
read -rs -p "Demo password: " DEMO_PASSWORD
echo
read -rs -p "Six-digit demo PIN: " DEMO_PIN
echo
export DEMO_EMAIL DEMO_PASSWORD DEMO_PIN
echo "Send ₹500 virtual funds from 8484170976 to rahul-demo@mesh and replay the same instruction once."
read -rp "Type SEND to continue: " confirm
[ "$confirm" = SEND ] || exit 0
node --env-file=.env src/scripts/pay-demo.js
