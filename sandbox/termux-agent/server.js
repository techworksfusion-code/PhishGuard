import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOTS_DIR = path.join(__dirname, 'shots');

function detectChromiumPath() {
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        `${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`,
        `${process.env.PROGRAMFILES || ''}\\Google\\Chrome\\Application\\chrome.exe`,
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
      : [
          '/data/data/com.termux/files/usr/bin/chromium-browser', // Termux
          '/usr/bin/chromium-browser',
          '/usr/bin/chromium',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/google-chrome',
        ];
  for (const p of candidates) {
    try { if (p && fsSync.existsSync(p)) return p; } catch { /* ignore */ }
  }
  return candidates[0];
}

const config = {
  port: Number(process.env.PORT || 8787),
  apiKey: process.env.SANDBOX_API_KEY || '',
  webhookSecret: process.env.WEBHOOK_SIGNING_SECRET || '',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
  chromiumPath: process.env.CHROMIUM_PATH || detectChromiumPath(),
  scanTimeoutMs: Number(process.env.SCAN_TIMEOUT_MS || 25000),
  navigationTimeoutMs: Number(process.env.NAVIGATION_TIMEOUT_MS || 15000),
  maxScreenshots: Math.max(1, Math.min(4, Number(process.env.MAX_SCREENSHOTS || 4))),
  maxConcurrent: Math.max(1, Number(process.env.MAX_CONCURRENT_SCANS || 1)),
  chromiumArgs: (process.env.CHROMIUM_ARGS || '--no-sandbox,--disable-dev-shm-usage')
    .split(',').map((s) => s.trim()).filter(Boolean),
};

for (const [name, value] of [['SANDBOX_API_KEY', config.apiKey], ['WEBHOOK_SIGNING_SECRET', config.webhookSecret]]) {
  if (!value || Buffer.byteLength(value) < 32) {
    console.error(`[config] ${name} must be set and at least 32 bytes.`);
    process.exit(1);
  }
}
if (!config.publicBaseUrl) {
  console.error('[config] PUBLIC_BASE_URL is required (your Cloudflare tunnel URL).');
  process.exit(1);
}

await fs.mkdir(SHOTS_DIR, { recursive: true });

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));

const jobs = new Map(); // job_id -> {status, ...}
let active = 0;
const queue = [];

function requireApiKey(req, res, next) {
  const supplied = req.get('x-api-key') || '';
  const a = Buffer.from(supplied);
  const b = Buffer.from(config.apiKey);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

function signBody(rawBody) {
  const digest = crypto.createHmac('sha256', config.webhookSecret).update(rawBody).digest('hex');
  return `sha256=${digest}`;
}

function isHttpUrl(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

function hostnameOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

function isPrivateHost(host) {
  // Best-effort guard: block obvious local/private targets. DNS rebinding is still possible;
  // production deployment should also enforce egress firewall rules.
  if (!host) return true;
  const h = host.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
    const [a, b] = h.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:')) return true;
  return false;
}

function safeScreenshotName(n) {
  return String(n).replace(/[^0-9]/g, '') || '0';
}

async function postCallback(callbackUrl, jobId, payload) {
  const raw = JSON.stringify(payload);
  const res = await fetch(callbackUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Signature': signBody(raw),
      'X-Job-Id': jobId,
    },
    body: raw,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Callback failed ${res.status}: ${text.slice(0, 200)}`);
  }
}

async function takeShot(page, jobId, index, stage) {
  const file = path.join(SHOTS_DIR, jobId, `${index}.png`);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, type: 'png', fullPage: false });
  return {
    stage,
    url: `${config.publicBaseUrl}/shots/${encodeURIComponent(jobId)}/${safeScreenshotName(index)}`,
    order: index,
  };
}

function computeVerdict({ submittedUrl, finalUrl, redirectChain, requestsByType, topHosts, errors }) {
  let score = 0;
  const reasons = [];
  const submittedHost = hostnameOf(submittedUrl);
  const finalHost = hostnameOf(finalUrl || submittedUrl);

  if (redirectChain.length > 1) { score += 2; reasons.push(`Redirect chain observed (${redirectChain.length - 1} hops).`); }
  if (submittedHost && finalHost && submittedHost !== finalHost) { score += 2; reasons.push(`Final host differs from submitted host (${submittedHost} → ${finalHost}).`); }
  if (topHosts.length >= 4) { score += 1; reasons.push(`Multiple external hosts contacted (${topHosts.length}).`); }
  if ((requestsByType.script || 0) >= 15) { score += 1; reasons.push(`High script activity (${requestsByType.script} script requests).`); }
  if ((requestsByType.document || 0) >= 3) { score += 1; reasons.push(`Multiple document navigations observed.`); }
  if (errors.length > 0) { reasons.push(`Browser reported ${errors.length} page/network error(s) during load.`); }
  if (reasons.length === 0) reasons.push('No strong dynamic risk indicators observed during passive load.');

  const maxScore = 7;
  const label = score >= 5 ? 'High' : score >= 3 ? 'Medium' : score >= 1 ? 'Low' : 'Clean';
  return { score, max_score: maxScore, label, reasons: reasons.slice(0, 12) };
}

async function runScan(job) {
  job.status = 'running';
  const startedAt = new Date();
  const timeline = [];
  const hostCounts = new Map();
  const requestsByType = {};
  const redirectChain = [job.url];
  const pageErrors = [];
  let reqCount = 0;
  let browser;

  const pushTimeline = () => {
    timeline.push({ t: Number(((Date.now() - startedAt.getTime()) / 1000).toFixed(2)), cumulative_requests: reqCount });
  };

  try {
    const targetHost = hostnameOf(job.url);
    if (isPrivateHost(targetHost)) {
      throw new Error('Target host is private/local and blocked by sandbox policy.');
    }

    browser = await puppeteer.launch({
      executablePath: config.chromiumPath,
      headless: true,
      acceptInsecureCerts: true,
      args: [
        ...config.chromiumArgs,
        '--disable-background-networking',
        '--disable-default-apps',
        '--disable-extensions',
        '--disable-sync',
        '--disable-translate',
        '--metrics-recording-only',
        '--mute-audio',
        '--no-first-run',
        '--safebrowsing-disable-auto-update',
        '--ignore-certificate-errors',
      ],
    });

    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 PhishGuardSandbox/1.0');
    page.setDefaultNavigationTimeout(config.navigationTimeoutMs);
    page.setDefaultTimeout(config.navigationTimeoutMs);

    await page.setRequestInterception(true);
    page.on('request', (req) => {
      try {
        const u = new URL(req.url());
        if (isPrivateHost(u.hostname.toLowerCase())) {
          req.abort('accessdenied');
          return;
        }
        reqCount += 1;
        const type = req.resourceType() || 'other';
        requestsByType[type] = (requestsByType[type] || 0) + 1;
        hostCounts.set(u.hostname.toLowerCase(), (hostCounts.get(u.hostname.toLowerCase()) || 0) + 1);
        if (timeline.length < 40) pushTimeline();
      } catch { /* ignore */ }
      req.continue().catch(() => {});
    });

    page.on('response', (res) => {
      const status = res.status();
      const headers = res.headers() || {};
      const loc = headers.location;
      if (status >= 300 && status < 400 && loc) {
        try {
          const abs = new URL(loc, res.url()).href;
          if (isHttpUrl(abs) && redirectChain[redirectChain.length - 1] !== abs) redirectChain.push(abs);
        } catch { /* ignore */ }
      }
    });

    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) {
        const u = frame.url();
        if (isHttpUrl(u) && redirectChain[redirectChain.length - 1] !== u) redirectChain.push(u);
      }
    });

    page.on('pageerror', (e) => { if (pageErrors.length < 10) pageErrors.push(String(e?.message || e)); });
    page.on('requestfailed', (r) => {
      if (pageErrors.length < 10) pageErrors.push(`${r.failure()?.errorText || 'failed'}:${r.resourceType()}`);
    });

    const deadline = startedAt.getTime() + config.scanTimeoutMs;
    const remainingNav = Math.max(1000, Math.min(config.navigationTimeoutMs, deadline - Date.now()));

    let finalUrl = job.url;
    try {
      const resp = await page.goto(job.url, { waitUntil: 'domcontentloaded', timeout: remainingNav });
      finalUrl = page.url() || resp?.url() || job.url;
    } catch (navErr) {
      pageErrors.push(`navigation:${navErr.message}`);
      finalUrl = page.url() || job.url;
    }

    // Let late network settle briefly, but never exceed total scan timeout.
    const settleMs = Math.max(0, Math.min(4000, deadline - Date.now()));
    if (settleMs > 0) await new Promise((r) => setTimeout(r, settleMs)).catch(() => {});
    pushTimeline();

    const screenshots = [];
    const stages = ['loaded', 'settled', 'final', 'late'].slice(0, config.maxScreenshots);
    for (let i = 0; i < stages.length; i += 1) {
      try {
        screenshots.push(await takeShot(page, job.job_id, i, stages[i]));
      } catch (shotErr) {
        pageErrors.push(`screenshot:${shotErr.message}`);
      }
    }

    await context.close().catch(() => {});

    const topHosts = [...hostCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([host, requests]) => ({ host, requests }));

    const verdict = computeVerdict({
      submittedUrl: job.url,
      finalUrl,
      redirectChain,
      requestsByType,
      topHosts,
      errors: pageErrors,
    });

    const finishedAt = new Date();
    const payload = {
      status: 'done',
      job_id: job.job_id,
      client_ref: job.client_ref,
      submitted_url: job.url,
      final_url: isHttpUrl(finalUrl) ? finalUrl : job.url,
      started_at: startedAt.toISOString(),
      finished_at: finishedAt.toISOString(),
      duration_seconds: Number(((finishedAt - startedAt) / 1000).toFixed(2)),
      verdict,
      navigation: {
        hop_count: Math.max(0, redirectChain.length - 1),
        hosts_contacted: topHosts.length,
        redirect_chain: redirectChain.filter(isHttpUrl).slice(0, 20),
      },
      screenshots,
      network_metrics: {
        requests_by_type: requestsByType,
        top_hosts: topHosts,
        timeline: timeline.slice(0, 40),
      },
    };

    await postCallback(job.callback_url, job.job_id, payload);
    job.status = 'done';
  } catch (err) {
    console.error(`[scan ${job.job_id}] failed:`, err.message);
    try {
      await postCallback(job.callback_url, job.job_id, {
        status: 'error',
        job_id: job.job_id,
        client_ref: job.client_ref,
        error: err.message.slice(0, 300),
      });
    } catch (cbErr) {
      console.error(`[scan ${job.job_id}] error callback failed:`, cbErr.message);
    }
    job.status = 'error';
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

function pumpQueue() {
  while (active < config.maxConcurrent && queue.length > 0) {
    const job = queue.shift();
    active += 1;
    runScan(job).finally(() => {
      active -= 1;
      pumpQueue();
    });
  }
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, active, queued: queue.length, publicBaseUrl: config.publicBaseUrl });
});

app.post('/scan', requireApiKey, express.json({ limit: '64kb' }), (req, res) => {
  const { url, client_ref, callback_url } = req.body || {};
  if (!isHttpUrl(url) || !isHttpUrl(callback_url)) {
    return res.status(400).json({ error: 'url and callback_url must be valid http(s) URLs.' });
  }
  if (typeof client_ref !== 'string' || client_ref.length < 1 || client_ref.length > 128) {
    return res.status(400).json({ error: 'client_ref is required.' });
  }
  // Callback must be to a known external host in production? We allow any http(s) here because
  // backend is already authenticated on this endpoint by x-api-key and signs callbacks back.

  const job_id = crypto.randomUUID();
  const job = { job_id, client_ref, url, callback_url, status: 'queued', created_at: Date.now() };
  jobs.set(job_id, job);
  queue.push(job);
  pumpQueue();
  res.status(202).json({ job_id, status: 'queued' });
});

app.get('/shots/:jobId/:n', requireApiKey, async (req, res) => {
  const { jobId, n } = req.params;
  if (!/^[A-Za-z0-9-]{1,128}$/.test(jobId) || !/^\d+$/.test(n)) {
    return res.status(404).end();
  }
  const file = path.join(SHOTS_DIR, jobId, `${safeScreenshotName(n)}.png`);
  try {
    await fs.access(file);
  } catch {
    return res.status(404).end();
  }
  res.set('Content-Type', 'image/png');
  res.set('Cache-Control', 'private, max-age=300');
  res.sendFile(file);
});

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error('[agent error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`[phishguard-termux-sandbox] listening on :${config.port}`);
  console.log(`[phishguard-termux-sandbox] public base ${config.publicBaseUrl}`);
  console.log(`[phishguard-termux-sandbox] chromium ${config.chromiumPath}`);
});
