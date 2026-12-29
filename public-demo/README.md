# Relay • Visitor demo
This standalone Express app shows encrypted queueing, hop-by-hop simulated forwarding and duplicate delivery. Launch starts a temporary ₹5,000 balance. Prepare a permit, encrypt ₹50, click Next hop three times, then confirm Send. Two requests should produce one receipt and ₹4,950. Use a hop limit of 2 to see a packet stop early.

Use Node 24. From public-demo run npm ci and npm start. Open http://localhost:3100. Use HTTPS on public hosts for Web Crypto. Run one instance. On Render use Root Directory public-demo, build npm ci, start npm start, health check /health and Free instance type. No environment secrets needed.

This intentionally omits personal sign-in, Atlas, real bank integration and persistent storage. Each launch creates a new demo session. Sessions expire in 30 minutes or when the process restarts. Reload to start over. Keep the page open for the offline queue demonstration. The source project in the parent directory contains the MongoDB and authentication implementation.
