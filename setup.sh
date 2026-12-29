#!/bin/bash
set -eu
test -f .env && test -f src/models/account.model.js || { echo "Run from upi-mesh"; exit 1; }
test -f src/scripts/claim.js || exit 1
if ! grep -q '^JWT_SECRET=' .env; then
  node -e 'require("fs").appendFileSync(".env","\nJWT_SECRET="+require("crypto").randomBytes(32).toString("hex")+"\n")'
fi
read -rs -p "New demo password (12–128 characters): " DEMO_PASSWORD
echo
read -rs -p "Fictional 6-digit PIN: " DEMO_PIN
echo
export DEMO_PASSWORD DEMO_PIN
node src/scripts/claim.js
