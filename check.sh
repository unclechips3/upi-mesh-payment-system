#!/bin/bash
set -eu
read -rp "Login email [rishit@example.com]: " DEMO_EMAIL
DEMO_EMAIL=${DEMO_EMAIL:-rishit@example.com}
read -rs -p "Demo password: " DEMO_PASSWORD
echo
export DEMO_PASSWORD DEMO_EMAIL
node --env-file=.env <<'JS'
async function check() {
    const url = "http://127.0.0.1:" + (process.env.PORT || 3000) + "/api";
    const balance = url + "/accounts/balance/8484170976";
    console.log("Without token:", (await fetch(balance)).status);
    const login = await fetch(url + "/auth/login", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({email:process.env.DEMO_EMAIL,password:process.env.DEMO_PASSWORD})
    });
    if (!login.ok) throw Error("Login returned " + login.status);
    const {token} = await login.json();
    const result = await fetch(balance, {headers:{Authorization:"Bearer " + token}});
    console.log("With token:", result.status, await result.text());
}
check().catch(e => { console.error(e.message); process.exitCode = 1; });
JS
