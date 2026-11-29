# PhishGuard Termux Sandbox Agent

Headless-browser dynamic analysis worker for PhishGuard. It runs on **Termux (Android)**, uses **Chromium headless** via `puppeteer-core`, and is exposed over WAN through a **Cloudflare Tunnel**.

When a link scan scores **> 60** (Suspicious/Dangerous), the PhishGuard backend queues a sandbox job and calls this agent. The agent opens the URL in an isolated headless browser, records redirects / network activity / screenshots, computes a passive verdict, then POSTs a signed callback to the backend. The backend generates a PDF report.

## 1. Termux setup (phone)

```bash
pkg update
pkg install -y nodejs-lts chromium cloudflared git
# or: pkg install nodejs chromium cloudflared git
```

Clone/copy this folder to the phone, then:

```bash
cd sandbox/termux-agent
cp .env.example .env
npm install
```

Edit `.env`:

```env
PORT=8787
SANDBOX_API_KEY=<same 32+ byte value as backend SANDBOX_API_KEY>
WEBHOOK_SIGNING_SECRET=<same 32+ byte value as backend WEBHOOK_SIGNING_SECRET>
PUBLIC_BASE_URL=https://sandbox.yourdomain.com
CHROMIUM_PATH=/data/data/com.termux/files/usr/bin/chromium-browser
CHROMIUM_ARGS=--no-sandbox,--disable-dev-shm-usage
```

> `SANDBOX_API_KEY` and `WEBHOOK_SIGNING_SECRET` must match the PhishGuard backend exactly. Generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## 2. Expose over WAN with Cloudflare Tunnel

Fast demo (temporary URL):

```bash
cloudflared tunnel --url http://localhost:8787
```

Copy the generated `https://....trycloudflare.com` URL and set it as `PUBLIC_BASE_URL` in `.env`, then restart the agent. For a stable demo, create a named tunnel:

```bash
cloudflared tunnel login
cloudflared tunnel create phishguard-sandbox
cloudflared tunnel route dns phishguard-sandbox sandbox.yourdomain.com
```

`~/.cloudflared/config-sandbox.yml`:

```yaml
tunnel: <TUNNEL-UUID>
credentials-file: /data/data/com.termux/files/home/.cloudflared/<TUNNEL-UUID>.json
ingress:
  - hostname: sandbox.yourdomain.com
    service: http://localhost:8787
  - service: http_status:404
```

Run:

```bash
cloudflared tunnel --config ~/.cloudflared/config-sandbox.yml run phishguard-sandbox
```

## 3. Run the agent

```bash
npm start
# health check
curl http://localhost:8787/health
```

Keep Termux awake for demos: acquire a wakelock from Termux notification / `termux-wake-lock`.

## 4. Configure the PhishGuard backend

In the backend `.env` (VPS):

```env
SANDBOX_API_BASE_URL=https://sandbox.yourdomain.com   # this agent's public URL
SANDBOX_API_KEY=<same value>
WEBHOOK_SIGNING_SECRET=<same value>
APP_WEBHOOK_BASE_URL=https://guard.fusiontechworks.in  # backend public URL
# Optional if sandbox is behind Cloudflare Access:
# CF_ACCESS_CLIENT_ID=...
# CF_ACCESS_CLIENT_SECRET=...
```

Restart backend. Now any **signed-in** scan with **rule score > 60** returns `dynamicAnalysis.status = "queued"` and the Sandbox tab shows real-time progress.

## 5. API contract (backend ↔ agent)

### `POST /scan` (backend → agent, `x-api-key` required)
Request:
```json
{
  "url": "http://suspicious.example",
  "client_ref": "uuid",
  "callback_url": "https://guard.fusiontechworks.in/api/webhooks/scan-done",
  "fill_form": false,
  "persona_runs": 0
}
```
Response: `202 { "job_id": "uuid", "status": "queued" }`

### Callback (agent → backend)
`POST callback_url` with headers:
- `Content-Type: application/json`
- `X-Job-Id: <job_id>`
- `X-Signature: sha256=<HMAC-SHA256(raw body, WEBHOOK_SIGNING_SECRET)>`

Body includes `status`, `job_id`, `client_ref`, `submitted_url`, `final_url`, `verdict`, `navigation`, `screenshots`, `network_metrics`.

### `GET /shots/:jobId/:n` (backend → agent, `x-api-key` required)
Returns PNG screenshot. Backend validates same-origin + `/shots/<jobId>/<digits>`.

## 6. Safety notes

- This is a **passive** inspection: the agent loads the page and observes redirects/network; it does **not** fill or submit forms.
- The agent blocks obvious private/local hosts and uses a fresh browser context. Production should also enforce egress firewall rules (deny RFC1918, link-local, metadata IPs) at the sandbox network.
- Treat scanned pages as hostile. Run the agent on a disposable/isolated device, not your personal daily-driver profile.
- Do not expose the agent without `SANDBOX_API_KEY`; keep the tunnel URL private.

## 7. Quick local smoke test (Windows/Linux dev machine)

```bash
cd sandbox/termux-agent
cp .env.example .env
# set CHROMIUM_PATH to your Chrome/Chromium
# set PUBLIC_BASE_URL=http://localhost:8787
npm install
npm start
curl http://localhost:8787/health
```
