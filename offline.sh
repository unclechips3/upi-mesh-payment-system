#!/bin/bash
set -eu
umask 077
if [ "${1:-}" = prepare ]; then
    echo "Authorize one virtual payment of up to ₹100 to rahul-demo@mesh within 24 hours. Funds are not reserved."
    read -rp "Email [rishit@example.com]: " DEMO_EMAIL
    DEMO_EMAIL=${DEMO_EMAIL:-rishit@example.com}
    read -rs -p "Demo password: " DEMO_PASSWORD
    echo
    read -rs -p "Demo PIN: " DEMO_PIN
    echo
    export DEMO_EMAIL DEMO_PASSWORD DEMO_PIN
elif [ "${1:-}" = send ]; then
    echo "Submit all pending demo packets to Rahul. Each may move virtual funds."
    read -rp "Type SEND to submit: " confirm
    [ "$confirm" = SEND ] || exit 0
fi
if [ "${1:-}" = prepare ] || [ "${1:-}" = send ]; then
    export PORT=$(node --env-file=.env -p 'Number(process.env.PORT || 3000)')
fi
node src/offline/client.js "$@"
