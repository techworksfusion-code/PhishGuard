import { useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { checkLink, register, requestOtp, verifyOtp as verifyOtpApi, login, logout, getSession, isAuthenticated, getGoogleAuthUrl, exchangeGoogleCode, voteLink, getLinkSummary, getAnalysisJob, getAnalysisJobs, downloadAnalysisReport, getIntegrations, createIntegrationLinkCode, unlinkIntegration } from './services/api.js';
import { fetchInboxMessages, isNativePlatform } from './services/smsInbox.js';
import { isGuardAvailable, getGuardStatus, requestGuardPermissions, setRealtimeEnabled, getQuarantine, deleteQuarantine, restoreQuarantine, getLastAlert, clearLastAlert, syncSessionToken, simulateSms } from './services/guard.js';

const activitySample = {
  domain: 'secure-account-help.example',
  registrar: 'Example Registrar, Inc.',
  registered: '12 Aug 2026',
  signal: 'Brand impersonation · credential request',
};

const DEFAULT_TAB = 'sandbox';

const navItems = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'inbox', label: 'Inbox', icon: 'inbox' },
  { id: 'scan', label: 'Scan', icon: 'scan' },
  { id: 'sandbox', label: 'Sandbox', icon: 'globe' },
  { id: 'activity', label: 'Activity', icon: 'activity' },
];

function Icon({ name, size = 20, ...props }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...props };
  const paths = {
    whatsapp: <><path d="M12 2.4a9.2 9.2 0 0 0-7.9 13.9L3 21l4.8-1.1A9.2 9.2 0 1 0 12 2.4Z" /><path d="M8.2 7.4c-.3.4-.6 1-.6 1.6 0 .5.2 1.1.5 1.7.7 1.5 2.1 3.1 3.7 4.1 1.2.8 2.4 1.2 3.2 1.2.7 0 1.3-.3 1.7-.8.2-.3.4-.8.4-1.1l-2.2-1.1-.9 1c-1.5-.6-2.7-1.8-3.3-3.3l.9-.9-1.1-2.2c-.7-.3-1.7-.6-2.3-.2Z" /></>,
    telegram: <path d="M23.9 3.8 20.3 20.8c-.3 1.2-1 1.5-2 .9l-5.4-4-2.6 2.5c-.3.3-.6.5-1.1.5l.4-5.6L19.7 6.9c.4-.4-.1-.6-.7-.2L6.6 14.6l-5.4-1.7c-1.2-.4-1.2-1.2.2-1.7l21-8c1-.4 1.8.2 1.5.6Z" fill="currentColor" stroke="none" />,
    home: <><path d="m3.5 10 8.5-7 8.5 7v10a1 1 0 0 1-1 1h-5v-7h-5v7h-5a1 1 0 0 1-1-1z" /></>,
    inbox: <><path d="M4 4h16l2 11v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4z" /><path d="M2 15h6l2 3h4l2-3h6" /></>,
    scan: <><path d="M8 4.5A8.5 8.5 0 0 1 20.5 17" /><path d="M5 7.5A8.5 8.5 0 0 0 17 20" /><path d="M8.5 12a3.5 3.5 0 1 1 7 0c0 2-1 3.5-2.5 5" /><path d="M12 8.5v3.8" /><path d="M12 16.2v.1" /></>,
    activity: <><path d="M2 12h4l3-8 5 16 3-8h5" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" /><path d="m9 12 2 2 4-4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    back: <><path d="m15 18-6-6 6-6" /><path d="M20 12H9" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1 0l2-2A5 5 0 0 0 12 3.9l-1.1 1.1" /><path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1" /></>,
    alert: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" /><path d="M12 8v5" /><path d="M12 17h.01" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3" /></>,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    close: <><path d="m18 6-12 12" /><path d="m6 6 12 12" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
    globe: <><circle cx="12" cy="12" r="10" /><path d="M2 12h20" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></>,
    card: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></>,
    flag: <><path d="M4 22V4" /><path d="M4 4c7-4 9 4 16 0v11c-7 4-9-4-16 0" /></>,
    help: <><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  };
  return <svg {...common}>{paths[name] || paths.shield}</svg>;
}

function Brand({ compact = false }) {
  return <div className="brand"><span className="brand-mark"><Icon name="shield" size={18} /></span>{!compact && <span>PhishGuard<span className="brand-dot">.</span></span>}</div>;
}

function AuthFlow({ stage, onStageChange, onComplete, initialProviderMessage = '' }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [contactMethod, setContactMethod] = useState('email');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');
  const [providerMessage, setProviderMessage] = useState(initialProviderMessage);
  const [otp, setOtp] = useState('');
  const [otpDestination, setOtpDestination] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [pendingAccount, setPendingAccount] = useState(null);

  const [apiError, setApiError] = useState('');

  const [otpCode, setOtpCode] = useState('');
  const [otpPurpose, setOtpPurpose] = useState('register');

  async function submit(event) {
    event.preventDefault();
    setError('');
    setApiError('');
    if (contactMethod === 'phone' && !/^\+?[\d\s()-]{7,20}$/.test(phone.trim())) {
      setError('Enter a valid phone number.');
      return;
    }
    if (stage === 'register' && !accepted) {
      setError('Please agree to the privacy notice to continue.');
      return;
    }
    const destination = contactMethod === 'phone' ? phone.trim() : email.trim();
    const displayName = stage === 'register' ? name.trim() : (contactMethod === 'phone' ? 'PhishGuard user' : email.split('@')[0].replace(/[._-]/g, ' '));
    setPendingAccount({ name: displayName || 'Alex Morgan', email: contactMethod === 'email' ? email.trim() : '' });
    setOtpDestination(destination);
    setOtp('');
    setOtpCode('');
    setOtpNotice('Sending verification code…');

    try {
      let otpResult;
      if (stage === 'register') {
        otpResult = await register({ name: name.trim(), email: contactMethod === 'email' ? email.trim() : undefined, phone: contactMethod === 'phone' ? phone.trim() : undefined, password });
      } else {
        const result = await login({ email: contactMethod === 'email' ? email.trim() : undefined, phone: contactMethod === 'phone' ? phone.trim() : undefined, password });
        if (result.requiresOtp) {
          setOtpNotice('Verification code sent.');
          if (result.code) setOtpCode(result.code);
          setOtpPurpose(stage);
          onStageChange('otp');
          return;
        }
        if (result.token && result.account) {
          onComplete(result.account);
          return;
        }
      }
      setOtpNotice('Verification code sent.');
      if (otpResult.code) setOtpCode(otpResult.code);
      setOtpPurpose(stage);
      onStageChange('otp');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to process your request.');
    }
  }

  async function verifyOtp(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    try {
      const destination = otpDestination;
      const purpose = otpPurpose;
      const registerPayload = otpPurpose === 'register' ? { name: pendingAccount?.name, email: contactMethod === 'email' ? otpDestination : undefined, phone: contactMethod === 'phone' ? otpDestination : undefined, password } : {};

      const result = await verifyOtpApi({ destination, code: otp, purpose, ...registerPayload });
      if (result.token && result.account) {
        onComplete(result.account);
      } else {
        setError('Verification failed. Please try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    }
  }

  function startSocialSignIn(provider) {
    if (provider !== 'Google') {
      setProviderMessage(`${provider} sign-in is not available yet. Use email/phone verification below.`);
      return;
    }

    setProviderMessage('Opening Google sign-in…');
    getGoogleAuthUrl()
      .then(({ url, state }) => {
        try {
          sessionStorage.setItem('phishguard_oauth_state', state);
        } catch {
          // Session storage unavailable — the backend still verifies the code itself.
        }
        window.location.assign(url);
      })
      .catch((err) => {
        setProviderMessage(
          err?.status === 503 || /not configured/i.test(err?.message || '')
            ? 'Google sign-in needs OAuth configuration. Connect the provider in the backend, or use email/phone demo verification below.'
            : (err?.message || 'Could not start Google sign-in. Try again or use email below.')
        );
      });
  }

  if (stage === 'splash') {
    return <main className="auth-shell splash-screen">
      <div className="splash-brand"><Brand /></div>
      <div className="splash-art" aria-hidden="true">
        <span className="splash-orbit orbit-one" /><span className="splash-orbit orbit-two" />
        <span className="splash-particle particle-one" /><span className="splash-particle particle-two" />
        <span className="splash-emblem"><Icon name="shield" size={60} /></span>
      </div>
      <div className="splash-copy"><p className="eyebrow">YOUR DIGITAL BODYGUARD</p><h1>Good messages in.<br />Bad actors out.</h1><p>Stay one step ahead of suspicious texts, links, and senders.</p></div>
      <div className="splash-bottom"><span className="loading-dots"><i /><i /><i /></span><span>Getting your protection ready</span></div>
      <button className="splash-skip" onClick={() => onStageChange('welcome')}>Skip intro</button>
    </main>;
  }

  if (stage === 'welcome') {
    return <main className="auth-shell welcome-screen">
      <div className="auth-brand"><Brand /></div>
      <div className="welcome-art" aria-hidden="true"><span className="welcome-ring ring-outer" /><span className="welcome-ring ring-inner" /><span className="welcome-shield"><Icon name="shield" size={56} /></span><span className="welcome-spark spark-a">✳</span><span className="welcome-spark spark-b">✳</span></div>
      <div className="welcome-copy"><p className="eyebrow">SAFER MESSAGING STARTS HERE</p><h1>Good messages in.<br />Bad actors out.</h1><p>Check suspicious links and stay a step ahead of scams.</p></div>
      <div className="auth-actions"><button className="primary-button" onClick={() => onStageChange('register')}>Get started <Icon name="arrow" size={18} /></button><p>Already protected? <button className="inline-auth-link" onClick={() => onStageChange('login')}>Sign in</button></p></div>
      <p className="auth-footnote"><Icon name="lock" size={14} /> Your privacy matters. Your data stays yours.</p>
    </main>;
  }

  if (stage === 'otp') {
    return <main className="auth-shell auth-form-screen otp-screen">
      <div className="auth-brand"><Brand /></div>
      <button className="auth-back" onClick={() => { setOtp(''); setError(''); onStageChange('login'); }}><Icon name="back" size={18} /> Back to sign in</button>
      <div className="auth-form-heading"><p className="eyebrow">VERIFICATION</p><h1>Check it's really you.</h1><p>Enter the 6-digit verification code for <strong>{otpDestination}</strong>.</p></div>
      <form className="auth-form otp-form" onSubmit={verifyOtp}>
        <label htmlFor="otp-code">ONE-TIME CODE</label>
        <input id="otp-code" className="otp-input" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="------" aria-describedby="otp-demo-note" required />
        <p id="otp-demo-note" className="auth-demo-note">{otpNotice}</p>
        {otpCode && <p className="auth-demo-note"><strong>Code (dev mode): {otpCode}</strong></p>}
        {apiError && <p className="auth-error" role="alert">{apiError}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="primary-button" type="submit" disabled={otp.length !== 6}>Verify and continue <Icon name="arrow" size={18} /></button>
      </form>
      <p className="auth-switch">Didn't receive a code? <button className="inline-auth-link" onClick={() => { setOtp(''); setError(''); setOtpNotice('Resending code…'); }}>Resend code</button></p>
      <p className="auth-footnote"><Icon name="lock" size={14} /> {otpCode ? 'Code shown above (dev mode)' : 'Verification code sent to your device.'}</p>
    </main>;
  }

  const registering = stage === 'register';
  return <main className="auth-shell auth-form-screen">
    <div className="auth-brand"><Brand /></div>
    <button className="auth-back" onClick={() => { setError(''); setProviderMessage(''); onStageChange('welcome'); }}><Icon name="back" size={18} /> Back</button>
    <div className="auth-form-heading"><p className="eyebrow">STEP {registering ? '02 / 02' : '01 / 02'}</p><h1>{registering ? 'Your safer inbox starts here.' : 'Welcome back.'}</h1><p>{registering ? 'Create an account to keep your protection in sync.' : 'Sign in to continue to your protection dashboard.'}</p></div>
    <form className="auth-form" onSubmit={submit}>
      {registering && <label>Full name<input autoComplete="name" required minLength="2" value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Morgan" /></label>}
      {contactMethod === 'email'
        ? <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="alex@example.com" /></label>
        : <label>Phone number<input type="tel" autoComplete="tel" inputMode="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1 555 123 4567" /></label>}
      {contactMethod === 'email' && <label>Password<input type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>}
      {registering && <label className="auth-consent"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /><span>I agree to the <strong>Privacy Policy</strong> and understand this is a frontend demo.</span></label>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit">{contactMethod === 'phone' ? 'Continue with phone' : registering ? 'Continue to verification' : 'Sign in'} <Icon name="arrow" size={18} /></button>
      {contactMethod === 'email' && <p className="auth-demo-note">A verification code will be sent to your email.</p>}
    </form>
    <div className="auth-divider"><span>OR CONTINUE WITH</span></div>
    <div className="social-auth">
      <button type="button" className="social-button" onClick={() => startSocialSignIn('Google')}><span className="google-mark">G</span>Google</button>
      <button type="button" className="social-button" onClick={() => startSocialSignIn('Apple')}><span className="apple-mark">●</span>Apple</button>
    </div>
    <button className="phone-auth-button" type="button" onClick={() => { setContactMethod((method) => method === 'email' ? 'phone' : 'email'); setError(''); setProviderMessage(''); }}><Icon name="message" size={17} /> {contactMethod === 'email' ? 'Use phone number instead' : 'Use email instead'}</button>
    {providerMessage && <p className="provider-notice" role="status">{providerMessage}</p>}
    <p className="auth-switch">{registering ? 'Already have an account?' : 'New here?'} <button className="inline-auth-link" onClick={() => { setError(''); onStageChange(registering ? 'login' : 'register'); }}>{registering ? 'Sign in' : 'Create an account'}</button></p>
    <p className="auth-footnote"><Icon name="lock" size={14} /> Protected by PhishGuard</p>
  </main>;
}

function SectionTitle({ eyebrow, title, action, actionLabel, onAction }) {
  return <div className="section-heading">{eyebrow && <p className="eyebrow">{eyebrow}</p>}<div className="section-title-row"><h2>{title}<span className="brand-dot">.</span></h2>{action && <button type="button" className="text-action" aria-label={actionLabel} onClick={onAction}>{action}{typeof action === 'string' && <Icon name="arrow" size={16} />}</button>}</div></div>;
}

// ---------- Real device SMS helpers ----------
// Mapping from the native plugin payload into the shape the UI renders.

function formatSmsTime(timestamp) {
  const date = new Date(Number(timestamp));
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return time;
  if (now.getTime() - date.getTime() < 7 * 24 * 60 * 60 * 1000) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function toInboxMessage(sms, index) {
  const sender = String(sms.sender || 'Unknown sender').trim() || 'Unknown sender';
  const derived = sender.replace(/[^A-Za-z\d]/g, '').slice(0, 2).toUpperCase();
  return {
    id: `${sms.id || 'sms'}-${index}`,
    sender,
    initials: derived || '··',
    time: formatSmsTime(sms.date),
    text: String(sms.body || ''),
    // Real messages have no verdict yet — neutral presentation.
    kind: 'safe',
    unread: sms.read === false,
  };
}

function MessageRow({ message, onClick }) {
  return <button className="message-row" onClick={() => onClick(message)}>
    <span className={`avatar ${message.kind === 'danger' ? 'avatar-danger' : ''}`}>{message.initials}</span>
    <span className="message-copy"><span className="message-top"><strong>{message.sender}</strong><time>{message.time}</time></span><span className="message-preview">{message.text}</span>{message.verified && <span className="verified"><Icon name="shield" size={14} /> Verified sender</span>}</span>
    {message.blocked && <span className="mini-risk">Blocked</span>}
  </button>;
}

// Fallback for quarantine entries saved before links were persisted.
function extractLinksFromBody(text) {
  if (!text) return [];
  const pattern = /(?:https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|in|net|org|co|io|xyz|top|tk|ml|cf|gq|click|icu|buzz|work|info|shop|live|online|site|store|app|link|pro|club|vip|cc|ru|cn|me)(?:\/[^\s<>"']*)?)/gi;
  const found = [];
  const seen = new Set();
  let match;
  while ((match = pattern.exec(text)) !== null && found.length < 5) {
    const previous = match.index > 0 ? text[match.index - 1] : '';
    if (previous === '@' || previous === '/' || /[a-z0-9._-]/i.test(previous)) continue;
    let raw = match[0].replace(/[\s.,;:!?)\]}>"']+$/, '');
    if (/^www\./i.test(raw)) raw = `http://${raw}`;
    try {
      const parsed = new URL(raw);
      if (!['http:', 'https:'].includes(parsed.protocol)) continue;
      const key = `${parsed.hostname}${parsed.pathname}${parsed.search}`.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        found.push(parsed.href);
      }
    } catch {
      // Not a real link.
    }
  }
  return found;
}

function hostOfLink(link) {
  try {
    return new URL(link).hostname;
  } catch {
    return link;
  }
}

function ReportSignal({ signal }) {
  return <div className="report-signal">
    <div className="report-signal-head"><strong>{signal.name || 'Finding'}</strong>{signal.points > 0 && <span className="report-points">+{signal.points}</span>}</div>
    {signal.detail && <p>{signal.detail}</p>}
  </div>;
}

function Toggle({ checked, onChange, label }) {
  return <button className={`toggle ${checked ? 'is-on' : ''}`} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}><span /></button>;
}

export default function App() {
  const [authStage, setAuthStage] = useState('loading');
  const [account, setAccount] = useState({ name: 'Alex Morgan', email: 'alex@example.com' });
  const [token, setTokenState] = useState(null);
  const [tab, setTabState] = useState(DEFAULT_TAB);
  const [page, setPageState] = useState('');
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('phishguard_theme') === 'dark' ? 'dark' : 'light';
    } catch (error) {
      console.warn('Could not read the saved appearance preference.', error);
      return 'light';
    }
  });
  const navigationDepth = useRef(0);
  const [url, setUrl] = useState('');
  const [scan, setScan] = useState(null);
  const [error, setError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [smsMessages, setSmsMessages] = useState([]);      // real device SMS
  const [smsStatus, setSmsStatus] = useState('idle');      // idle | loading | ready | denied | unavailable
  const [smsError, setSmsError] = useState('');
  const [history, setHistory] = useState([]);
  const [upvoted, setUpvoted] = useState(false);
  const [settings, setSettings] = useState({ detection: true, links: true, unknown: true, realtime: true, scamAlerts: true, blockedAlerts: true, privateAnalysis: true, anonymousSharing: false });
  const [googleAuthError, setGoogleAuthError] = useState('');
  const [guard, setGuard] = useState({ available: false, enabled: false, smsPermission: false, notifications: false, quarantineCount: 0, blockedCount: 0, scannedCount: 0 });
  const [guardAlert, setGuardAlert] = useState(null);
  const [quarantine, setQuarantine] = useState([]);
  const [guardBusy, setGuardBusy] = useState(false);
  const [guardTestResult, setGuardTestResult] = useState('');
  const [analysisJob, setAnalysisJob] = useState(null);
  const [analysisError, setAnalysisError] = useState('');
  const [integrationStatus, setIntegrationStatus] = useState(null);
  const [integrationLoading, setIntegrationLoading] = useState(false);
  const [integrationCode, setIntegrationCode] = useState(null);
  const [integrationMessage, setIntegrationMessage] = useState('');
  const [integrationBusy, setIntegrationBusy] = useState(false);
  const [analysisJobs, setAnalysisJobs] = useState([]);
  const [analysisJobsLoading, setAnalysisJobsLoading] = useState(false);
  const [analysisJobsError, setAnalysisJobsError] = useState('');
  const [analysisJobsRefresh, setAnalysisJobsRefresh] = useState(0);

  // "Continue with Google" returns to /auth/google/callback?code=…&state=…
  // Finish the sign-in before anything else is shown.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');

    if (window.location.pathname !== '/auth/google/callback' || !code) {
      return undefined;
    }

    let active = true;
    (async () => {
      window.history.replaceState(null, '', '/');
      try {
        const storedState = sessionStorage.getItem('phishguard_oauth_state');
        sessionStorage.removeItem('phishguard_oauth_state');
        if (storedState && state && storedState !== state) {
          throw new Error('Sign-in expired. Please try again.');
        }
        const payload = await exchangeGoogleCode(code);
        if (active && payload.account) {
          setAccount(payload.account);
          setAuthStage('app');
        } else if (active) {
          setAuthStage('splash');
        }
      } catch (err) {
        if (active) {
          setGoogleAuthError(err?.message || 'Google sign-in failed. Try email sign-in below.');
          setAuthStage('welcome');
        }
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function initAuth() {
      try {
        if (isAuthenticated()) {
          const session = await getSession();
          if (active && session.account) {
            setAccount(session.account);
            setTokenState(getTokenFromApi());
            setAuthStage('app');
            return;
          }
        }
      } catch {
        // Session invalid, fall through to auth flow
      }
      if (active) setAuthStage('splash');
    }
    initAuth();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('phishguard_theme', theme);
    } catch (error) {
      console.warn('Could not save the appearance preference.', error);
    }
  }, [theme]);

  function getTokenFromApi() {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('phishguard_token');
    }
    return null;
  }

  useEffect(() => {
    if (authStage !== 'app') return undefined;

    navigationDepth.current = 0;
    const currentRoute = { tab, page, depth: navigationDepth.current };
    const routeState = { phishGuardRoute: currentRoute };
    window.history.replaceState(routeState, '', window.location.href);

    function handlePopState(event) {
      const previousRoute = event.state?.phishGuardRoute;
      if (previousRoute) {
        navigationDepth.current = previousRoute.depth || 0;
        setTabState(previousRoute.tab);
        setPageState(previousRoute.page);
        return;
      }

      const homeRoute = { tab: DEFAULT_TAB, page: '', depth: 0 };
      navigationDepth.current = homeRoute.depth;
      setTabState(homeRoute.tab);
      setPageState(homeRoute.page);
      window.history.replaceState({ phishGuardRoute: homeRoute }, '', window.location.href);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [authStage]);

  useEffect(() => {
    if (authStage !== 'app' || !Capacitor.isNativePlatform()) return undefined;

    let active = true;
    let backButtonListener;
    CapacitorApp.addListener('backButton', () => {
      const currentRoute = window.history.state?.phishGuardRoute;
      if (currentRoute?.depth > 0) {
        window.history.back();
      } else {
        CapacitorApp.exitApp();
      }
    }).then((listener) => {
      if (active) {
        backButtonListener = listener;
      } else {
        listener.remove();
      }
    }).catch((error) => {
      console.error('Unable to register the native back-button handler.', error);
    });

    return () => {
      active = false;
      backButtonListener?.remove();
    };
  }, [authStage]);

  // Real-time SMS protection: hydrate native status, sync the session token,
  // and poll for alerts raised by the background receiver.
  useEffect(() => {
    if (authStage !== 'app' || !isGuardAvailable()) return undefined;

    let active = true;
    let timer;

    async function refreshGuard() {
      try {
        const status = await getGuardStatus();
        if (!active) return;
        setGuard({ available: true, ...status });

        const currentToken = getTokenFromApi();
        syncSessionToken(currentToken || '').catch(() => {});

        const items = await getQuarantine();
        if (active) setQuarantine(items);

        const alert = await getLastAlert();
        if (active && alert && alert.verdict !== 'Low risk') {
          setGuardAlert(alert);
        }
      } catch {
        // Plugin not ready yet — retry on the next tick.
      }
    }

    refreshGuard();
    timer = setInterval(refreshGuard, 8000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authStage]);

  async function refreshGuardState() {
    if (!isGuardAvailable()) return;
    try {
      const status = await getGuardStatus();
      setGuard({ available: true, ...status });
      setQuarantine(await getQuarantine());
    } catch {
      // Keep the last known state.
    }
  }

  async function toggleRealtime(value) {
    if (!isGuardAvailable()) {
      setSettings((current) => ({ ...current, realtime: value }));
      return;
    }
    setGuardBusy(true);
    setError('');
    try {
      if (value) await requestGuardPermissions();
      const status = await setRealtimeEnabled(value);
      setGuard({ available: true, ...status });
      await refreshGuardState();
    } catch (guardError) {
      setError(guardError?.message || 'Could not change real-time protection.');
    } finally {
      setGuardBusy(false);
    }
  }

  async function dismissGuardAlert() {
    setGuardAlert(null);
    try {
      await clearLastAlert();
    } catch {
      // Nothing to clear.
    }
  }

  async function removeQuarantined(id) {
    try {
      await deleteQuarantine(id);
      await refreshGuardState();
    } catch {
      // Leave the item in place so the user can retry.
    }
  }

  async function restoreQuarantined(id) {
    try {
      await restoreQuarantine(id);
      await refreshGuardState();
    } catch {
      // Leave the item in place so the user can retry.
    }
  }

  function openAlertDetails(item) {
    setSelectedAlert(item);
    setPage('alert-details');
  }

  async function runGuardTest(kind) {
    if (!isGuardAvailable()) return;
    const scamText = 'URGENT: Your SBI account will be blocked. Complete KYC now and share your OTP at http://sbi-kyc-update.xyz/login';
    const safeText = 'Your OTP is 482913. Do not share it with anyone.';
    setGuardTestResult('Running the native pipeline…');
    try {
      const result = await simulateSms({
        text: kind === 'scam' ? scamText : safeText,
        sender: kind === 'scam' ? 'PhishGuard test scam' : 'PhishGuard test safe',
      });
      const alert = result?.alert || null;
      if (alert) {
        setGuardAlert(alert);
        setGuardTestResult(`Alert raised: ${alert.verdict} (${alert.score}/100). Check your notifications.`);
      } else {
        setGuardTestResult('Safe message processed — no alert (expected).');
      }
      await refreshGuardState();
    } catch (testError) {
      setGuardTestResult(testError?.message || 'Test failed.');
    }
  }

  const visibleMessages = useMemo(() => smsMessages.map(toInboxMessage).filter((message) => {
    const matchesSearch = `${message.sender} ${message.text}`.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'All' || (filter === 'Unread' && message.unread);
    return matchesSearch && matchesFilter;
  }), [smsMessages, search, filter]);

  async function loadInbox() {
    if (!isNativePlatform()) {
      setSmsStatus('unavailable');
      return;
    }
    setSmsStatus('loading');
    setSmsError('');
    try {
      const list = await fetchInboxMessages({ limit: 200 });
      setSmsMessages(list);
      setSmsStatus('ready');
    } catch (smsLoadError) {
      if (/PERMISSION_DENIED/i.test(smsLoadError?.message || '')) {
        setSmsStatus('denied');
      } else {
        setSmsStatus('unavailable');
        setSmsError(smsLoadError?.message || 'Could not read the SMS inbox.');
      }
    }
  }

  // Load (or refresh) the inbox whenever the Messages tab opens.
  useEffect(() => {
    if (authStage !== 'app' || tab !== 'inbox') return undefined;
    loadInbox();
    return undefined;
  }, [authStage, tab]);

  useEffect(() => {
    const jobId = scan?.dynamicAnalysis?.jobId;
    if (authStage !== 'app' || page !== 'scan-result' || !jobId) return undefined;

    let active = true;
    let timer;
    async function refreshAnalysis() {
      try {
        const job = await getAnalysisJob(jobId);
        if (!active) return;
        setAnalysisJob(job);
        setAnalysisError('');
        const deliveriesPending = Object.values(job.deliveries || {}).includes('pending');
        if (job.status === 'error' || (job.status === 'done' && !deliveriesPending)) clearInterval(timer);
      } catch (jobError) {
        if (active) setAnalysisError(jobError instanceof Error ? jobError.message : 'Could not load dynamic analysis.');
      }
    }

    refreshAnalysis();
    timer = setInterval(refreshAnalysis, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authStage, page, scan?.dynamicAnalysis?.jobId]);

  useEffect(() => {
    if (authStage !== 'app' || page !== 'integrations') return undefined;
    let active = true;
    setIntegrationStatus(null);
    setIntegrationLoading(true);
    async function refreshIntegrations() {
      try {
        const status = await getIntegrations();
        if (active) {
          setIntegrationStatus(status);
          setIntegrationLoading(false);
        }
      } catch (statusError) {
        if (active) {
          setIntegrationLoading(false);
          setIntegrationMessage(statusError?.message || 'Could not load connected services.');
        }
      }
    }
    refreshIntegrations();
    const timer = setInterval(refreshIntegrations, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authStage, page]);

  useEffect(() => {
    if (integrationCode && integrationStatus?.[integrationCode.channel]?.connected) {
      setIntegrationCode(null);
    }
  }, [integrationCode, integrationStatus]);

  useEffect(() => {
    if (authStage !== 'app' || tab !== 'sandbox' || page) return undefined;
    let active = true;
    setAnalysisJobsLoading(true);
    setAnalysisJobsError('');
    getAnalysisJobs()
      .then((jobs) => {
        if (active) setAnalysisJobs(jobs);
      })
      .catch((jobsError) => {
        if (active) setAnalysisJobsError(jobsError instanceof Error ? jobsError.message : 'Could not load your analysis history.');
      })
      .finally(() => {
        if (active) setAnalysisJobsLoading(false);
      });
    return () => { active = false; };
  }, [authStage, tab, page, analysisJobsRefresh]);

  if (authStage !== 'app') {
    return <AuthFlow
      stage={authStage}
      onStageChange={setAuthStage}
      initialProviderMessage={googleAuthError && authStage === 'welcome' ? googleAuthError : ''}
      onComplete={async (newAccount) => {
        setAccount(newAccount);
        setTabState(DEFAULT_TAB);
        setPageState('');
        setAuthStage('app');
      }}
    />;
  }

  function navigateTo(nextTab, nextPage = '') {
    if (tab === nextTab && page === nextPage) return;

    if (authStage === 'app') {
      const depth = navigationDepth.current + 1;
      navigationDepth.current = depth;
      window.history.pushState({ phishGuardRoute: { tab: nextTab, page: nextPage, depth } }, '', window.location.href);
    }
    setTabState(nextTab);
    setPageState(nextPage);
  }

  function setPage(nextPage) {
    if (!nextPage) {
      goBack();
      return;
    }
    navigateTo(tab, nextPage);
  }
  function goBack() {
    if (navigationDepth.current > 0) {
      window.history.back();
    } else {
      navigateTo('home');
    }
  }
  function openTab(id) { navigateTo(id); setSelectedMessage(null); }
  async function openAnalysisJob(jobSummary) {
    setAnalysisJobsError('');
    try {
      const job = await getAnalysisJob(jobSummary.id);
      setAnalysisJob(job);
      setScan({
        host: job.host,
        score: job.score,
        verdict: job.verdict,
        signals: job.signals.map((signal) => ({ title: signal.name || signal.title || 'Finding', detail: signal.detail || '', points: signal.points || 0 })),
        urlHash: null,
        dynamicAnalysis: { status: job.status === 'error' ? 'unavailable' : 'queued', jobId: job.id },
      });
      setTabState('scan');
      setPageState('scan-result');
      navigationDepth.current += 1;
      window.history.pushState({ phishGuardRoute: { tab: 'scan', page: 'scan-result', depth: navigationDepth.current } }, '', window.location.href);
    } catch (jobError) {
      setAnalysisJobsError(jobError instanceof Error ? jobError.message : 'Could not open this sandbox analysis.');
    }
  }
  async function runScan(event) {
    event?.preventDefault();
    setError('');
    setIsScanning(true);
    try {
      const result = await checkLink(url);
      if (result.error) {
        setError(result.error);
        return;
      }
      setAnalysisJob(null);
      setAnalysisError('');
      setScan(result);
      setHistory((items) => [{ ...result, raw: url, time: 'Just now' }, ...items].slice(0, 5));
      setPage('scan-result');
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : 'Unable to check this link. Please try again.');
    } finally {
      setIsScanning(false);
    }
  }

  async function connectIntegration(channel) {
    setIntegrationBusy(true);
    setIntegrationMessage('');
    setIntegrationCode(null);
    try {
      const result = await createIntegrationLinkCode(channel);
      setIntegrationCode(result);
      setIntegrationMessage(result.instructions || 'Follow the instructions to connect your account.');
    } catch (connectionError) {
      setIntegrationMessage(connectionError?.message || 'Could not start the connection.');
    } finally {
      setIntegrationBusy(false);
    }
  }

  async function disconnectIntegration(channel) {
    setIntegrationBusy(true);
    setIntegrationMessage('');
    try {
      await unlinkIntegration(channel);
      setIntegrationStatus(await getIntegrations());
      setIntegrationCode(null);
      setIntegrationMessage(`${channel === 'telegram' ? 'Telegram' : 'WhatsApp'} disconnected.`);
    } catch (disconnectError) {
      setIntegrationMessage(disconnectError?.message || 'Could not disconnect the service.');
    } finally {
      setIntegrationBusy(false);
    }
  }

  function renderHome() {
    return <div className="home-view">
      <section className="hero">
        <div className="hero-top"><Brand /><button className="icon-button notification-button" aria-label="Notifications" onClick={() => setPage('notifications')}><Icon name="bell" /><i /></button></div>
        <p className="greeting">Good morning, {account.name.split(' ')[0]} <span className="sun">✳</span></p>
        <h1>Your inbox is in<br />safe hands.</h1>
        <button className="protection-card" onClick={() => setPage('protection')}>
          <span className="protection-icon"><Icon name="shield" size={24} /></span><span><strong>{guard.available && !guard.enabled ? 'Turn on real-time protection' : 'Protection is active'}</strong><small>{guard.available && !guard.enabled ? 'Incoming SMS is not being checked yet.' : 'Watching out for you, around the clock.'}</small></span><Icon name="chevron" size={18} />
        </button>
      </section>
      <div className="home-content">
        <p className="sample-data-banner"><Icon name="shield" size={15} /> {guard.available ? (guard.enabled ? 'Real-time protection is on — live data from this device.' : 'Real-time protection is off — enable it in Protection settings.') : 'Real-time SMS stats are available in the PhishGuard Android app.'}</p>
        {guard.available && !guard.enabled && <button className="guard-setup-card" onClick={() => setPage('protection')}><span className="guard-setup-icon"><Icon name="shield" size={22} /></span><span><strong>Turn on real-time SMS protection</strong><small>Check every incoming message and warn you instantly.</small></span><Icon name="chevron" size={18} /></button>}
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-icon"><Icon name="alert" /></div><strong>{guard.available ? guard.quarantineCount : '—'}</strong><span>Threats blocked</span><small className="preview-data-label">{guard.available ? 'On this device' : 'Android app only'}</small></div>
          <div className="stat-card"><div className="stat-icon"><Icon name="message" /></div><strong>{guard.available ? guard.scannedCount : '—'}</strong><span>Texts checked</span><small className="preview-data-label">{guard.available ? 'On this device' : 'Android app only'}</small></div>
        </div>
        <SectionTitle title="Recent messages" action="See all" onAction={() => openTab('inbox')} />
        <div className="activity-list">
          {smsStatus === 'ready' && smsMessages.slice(0, 2).map((sms, index) => {
            const row = toInboxMessage(sms, index);
            return <button className="activity-row" key={row.id} onClick={() => { setSelectedMessage(row); setPage('message-details'); }}><span className="activity-symbol"><Icon name="message" /></span><span><strong>{row.sender}</strong><small>{row.time} · {row.text.slice(0, 48)}{row.text.length > 48 ? '…' : ''}</small></span><Icon name="chevron" size={18} /></button>;
          })}
          {smsStatus !== 'ready' && <button className="activity-row" onClick={() => openTab('inbox')}><span className="activity-symbol"><Icon name="message" /></span><span><strong>Open your inbox</strong><small>Real messages from your phone appear here in the app.</small></span><Icon name="chevron" size={18} /></button>}
        </div>
        <button className="scan-promo" onClick={() => openTab('scan')}><span className="scan-promo-icon"><Icon name="link" /></span><span><strong>Got a suspicious link?</strong><small>Check it before you tap.</small></span><Icon name="arrow" /></button>
        <p className="privacy-note"><Icon name="lock" size={14} /> Messages are checked in a one-shot scan and never stored.</p>
      </div>
    </div>;
  }

  function renderInbox() {
    const statusBanners = {
      loading: <p className="sample-data-banner"><Icon name="shield" size={15} /> Reading your messages…</p>,
      ready: <p className="sample-data-banner"><Icon name="shield" size={15} /> {smsMessages.length} messages from your device · stays on your phone.</p>,
      denied: <p className="sample-data-banner"><Icon name="lock" size={15} /> PhishGuard needs permission to read SMS.</p>,
      unavailable: <p className="sample-data-banner"><Icon name="shield" size={15} /> Your SMS inbox is available in the PhishGuard Android app{smsError ? ` (${smsError})` : ''}.</p>,
    };
    return <div className="page-content">
      <SectionTitle eyebrow="MESSAGES" title="Your inbox" action="Refresh" onAction={() => loadInbox()} />
      {statusBanners[smsStatus]}
      {smsStatus === 'denied' && <button className="primary-button" onClick={() => loadInbox()}>Allow SMS access</button>}
      <label className="search-box"><Icon name="search" size={18} /><input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" /></label>
      <div className="filter-tabs">{['All', 'Unread'].map((value) => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{value}</button>)}</div>
      <div className="message-list">
        {smsStatus === 'loading' && <p className="empty-state">Reading your messages…</p>}
        {smsStatus !== 'loading' && visibleMessages.map((message) => <MessageRow key={message.id} message={message} onClick={(item) => { setSelectedMessage(item); setPage('message-details'); }} />)}
        {smsStatus !== 'loading' && visibleMessages.length === 0 && <p className="empty-state">{smsStatus === 'ready' ? 'No messages match that search.' : 'Your real messages will appear here — open the PhishGuard Android app.'}</p>}
      </div>
      <div className="inbox-privacy"><Icon name="lock" size={16} /> The message list stays on your phone. Real-time checks send the text once and never store it.</div>
    </div>;
  }

  function renderScan() {
    return <div className="page-content scan-page">
      <SectionTitle eyebrow="LINK SCANNER" title="Think before you click." />
      <p className="subheading">Paste a link and we'll look for signs of a scam.</p>
      <div className="scanner-visual"><div className="scanner-ring"><div><Icon name="search" size={54} /></div></div><span className="scanner-shield"><Icon name="shield" size={18} /></span><span className="scanner-link"><Icon name="link" size={18} /></span></div>
      <form className="scan-form" onSubmit={runScan}>
        <label htmlFor="link-input">LINK TO CHECK</label>
        <input id="link-input" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" value={url} onChange={(event) => { setUrl(event.target.value); setError(''); }} placeholder="https://example.com" />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button" type="submit" disabled={isScanning}>{isScanning ? <><span className="button-spinner" aria-hidden="true" /> Checking link…</> : <>Check link <Icon name="arrow" size={18} /></>}</button>
      </form>
      <div className="scan-privacy"><Icon name="lock" size={16} /><span><strong>We never open the link.</strong><small>Only the address text is checked.</small></span></div>
      {history.length > 0 && <div className="recent-checks"><div className="simple-title"><strong>Recent checks</strong><button onClick={() => setHistory([])}>Clear</button></div>{history.slice(0, 3).map((item, index) => <button className="check-history-row" key={`${item.host}-${index}`} onClick={() => { setAnalysisJob(null); setAnalysisError(''); setScan(item); setPage('scan-result'); }}><span className={`risk-dot ${item.verdict.toLowerCase().replace(' ', '-')}`} /><span>{item.host}</span><small>{item.verdict}</small></button>)}</div>}
    </div>;
  }

  function renderScanResult() {
    if (!scan) return renderScan();
    const risk = scan.verdict.toLowerCase().replace(' ', '-');
    const dynamic = scan.dynamicAnalysis;
    const dynamicResult = analysisJob?.result;
    return <div className="page-content result-page">
      <button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> Back to scanner</button>
      <div className={`result-hero ${risk}`}>
        <div className="result-hero-top">
          <span className="result-icon"><Icon name={scan.verdict === 'Low risk' ? 'shield' : 'alert'} size={26} /></span>
          <span className={`risk-label ${risk}`}>{scan.verdict}</span>
        </div>
        <p className="eyebrow">LINK ANALYSIS</p>
        <h2>{scan.verdict === 'Low risk' ? 'Looks safe to us.' : scan.verdict === 'Suspicious' ? 'Be careful with this.' : "We wouldn't open this."}</h2>
        <p>{scan.verdict === 'Low risk' ? 'No known red flags were found. Stay alert, even with links that look familiar.' : 'This link shows signs that may point to a fraudulent website.'}</p>
        <div className="score-wrap"><span>Risk score</span><strong>{scan.score}<small>/100</small></strong><div className="score-track"><i style={{ width: `${scan.score}%` }} /></div></div>
      </div>
      <div className="domain-chip"><Icon name="globe" size={18} /><span>{scan.host}</span><strong className={`risk-label ${risk}`}>{scan.verdict}</strong></div>
      {scan.urlHash && <CommunityVotes urlHash={scan.urlHash} />}
      {dynamic && dynamic.status !== 'not_triggered' && <section className="dynamic-report-card">
        <div className="dynamic-report-heading">
          <span className="dynamic-report-icon"><Icon name="scan" size={21} /></span>
          <span className="dynamic-report-title"><strong>Dynamic analysis</strong><small>Passive check · external worker</small></span>
          {analysisJob?.status && <span className={`job-status ${analysisJob.status}`}><i />{analysisJob.status}</span>}
        </div>
        {dynamic.status === 'sign_in_required' && <div className="analysis-state"><p>Sign in to run a dynamic analysis for this link.</p></div>}
        {dynamic.status === 'unavailable' && <div className="analysis-state"><p>The sandbox is not configured yet. The rule-based result is still available.</p></div>}
        {dynamic.status === 'queued' && !analysisJob && <div className="analysis-state"><span className="analysis-spinner" /><p role="status">Your analysis is queued and will start shortly.</p></div>}
        {(analysisJob?.status === 'queued' || analysisJob?.status === 'running') && <div className="analysis-state"><span className="analysis-spinner" /><p role="status">Checking page navigation and network behavior. Disposable Linux isolation is a deployment requirement; forms are never filled or submitted.</p></div>}
        {analysisJob?.status === 'error' && <div className="analysis-state error"><Icon name="alert" size={18} /><p role="alert">Dynamic analysis could not be completed. Your rule-based result is unchanged.</p></div>}
        {analysisJob?.status === 'done' && dynamicResult && <>
          <div className="dynamic-report-verdict"><span className="eyebrow">SANDBOX VERDICT</span><strong>{dynamicResult.verdict?.label || 'Unrated'}</strong><small>{dynamicResult.duration_seconds ?? '—'} sec analysis</small></div>
          <div className="dynamic-report-summary">
            <span><Icon name="arrow" size={16} /><small>Redirects</small><strong>{dynamicResult.navigation?.hop_count ?? 0}</strong></span>
            <span><Icon name="globe" size={16} /><small>Hosts contacted</small><strong>{dynamicResult.navigation?.hosts_contacted ?? 0}</strong></span>
            <span><Icon name="scan" size={16} /><small>Screenshots</small><strong>{dynamicResult.screenshots?.length || 0}</strong></span>
          </div>
          {dynamicResult.final_url && <p className="dynamic-final-url"><strong>Final URL</strong><code>{dynamicResult.final_url}</code></p>}
          {dynamicResult.verdict?.reasons?.length > 0 && <div className="sandbox-reasons"><h3>Why this verdict</h3><ul>{dynamicResult.verdict.reasons.map((reason, index) => <li key={`reason-${index}`}>{reason}</li>)}</ul></div>}
          {dynamicResult.navigation?.redirect_chain?.length > 0 && <div className="sandbox-evidence"><h3>Redirect chain</h3><ol>{dynamicResult.navigation.redirect_chain.map((redirect, index) => <li key={`redirect-${index}`}><code>{redirect}</code></li>)}</ol></div>}
          {(dynamicResult.network_metrics?.top_hosts?.length > 0 || Object.keys(dynamicResult.network_metrics?.requests_by_type || {}).length > 0) && <div className="sandbox-network">
            <h3>Network activity</h3>
            {dynamicResult.network_metrics?.top_hosts?.length > 0 && <ul className="sandbox-hosts">{dynamicResult.network_metrics.top_hosts.map((host, index) => <li key={`host-${index}`}><code>{host.host}</code><span>{host.requests} requests</span></li>)}</ul>}
            {Object.keys(dynamicResult.network_metrics?.requests_by_type || {}).length > 0 && <div className="sandbox-request-types">{Object.entries(dynamicResult.network_metrics.requests_by_type).map(([type, count]) => <span key={type}><small>{type}</small><strong>{count}</strong></span>)}</div>}
          </div>}
          <p className="report-included"><Icon name="check" size={15} /> The evidence package is sent as a PDF to connected services.</p>
          {analysisJob.hasReport && <button className="outline-button sandbox-pdf-button" onClick={async () => {
            try { setAnalysisError(''); await downloadAnalysisReport(analysisJob.id); }
            catch (downloadErr) { setAnalysisError(downloadErr instanceof Error ? downloadErr.message : 'Could not download the PDF report.'); }
          }}><Icon name="download" size={17} /> Download PDF report</button>}
          {analysisJob.deliveries && <p className="delivery-status" role="status">
            {Object.entries(analysisJob.deliveries).map(([channel, status]) => <span key={channel} className={`delivery-chip ${channel}`}><Icon name={channel === 'telegram' ? 'telegram' : 'whatsapp'} size={14} />{channel}: {status}</span>)}
          </p>}
          <p className="delivery-hint">Manage delivery destinations in Profile → Connected services.</p>
        </>}
        {analysisError && <p className="form-error" role="alert">{analysisError}</p>}
      </section>}
      <div className="result-section"><h3>What stood out</h3>{scan.signals.length ? scan.signals.map((signal, index) => <div className="signal-row" key={`${signal.title}-${index}`}><span className="signal-icon"><Icon name={signal.title.includes('secure') ? 'lock' : 'alert'} size={17} /></span><span><strong>{signal.title}</strong><small>{signal.detail}</small></span></div>) : <div className="signal-row"><span className="signal-icon safe"><Icon name="check" size={17} /></span><span><strong>No known red flags found</strong><small>This is not a guarantee that the website is safe.</small></span></div>}</div>
      <div className="advisory"><Icon name="lock" size={18} /><span><strong>Remember</strong><small>Never share your password, PIN, or one-time passcode from a link.</small></span></div>
      <button className="primary-button" onClick={() => { setUrl(''); setError(''); setPage(''); }}>Check another link <Icon name="arrow" size={18} /></button>
      <p className="demo-disclaimer">Scan results come from the PhishGuard backend API.</p>
    </div>;
  }

  function renderActivity() {
    return <div className="page-content activity-page">
      <SectionTitle eyebrow="THREAT INTELLIGENCE" title="Activity" />
      <p className="sample-data-banner"><Icon name="shield" size={15} /> Example case for preview. Live link checks appear in Scan results.</p>
      <div className="activity-case-card">
        <div className="captured-banner"><span className="banner-icon"><Icon name="scan" /></span><span><strong>AI monitoring system</strong><small>Suspicious SMS intercepted · Case SM-0241</small></span><span className="captured-tag">SAMPLE</span></div>
        <div className="activity-case-summary"><span><small>CASE STATUS</small><strong><i /> Captured for review</strong></span><span><small>RISK LEVEL</small><strong className="activity-risk">High risk</strong></span><span><small>DETECTION</small><strong>3 signals</strong></span></div>
        <div className="content-section"><h3><span className="activity-section-icon"><Icon name="message" size={16} /></span>Captured message</h3><div className="captured-message"><p>URGENT: Your account is locked. Verify your identity now at secure-account-help.example</p><small>From Unknown sender · Sample SMS</small></div></div>
        <div className="content-section"><h3><span className="activity-section-icon"><Icon name="globe" size={16} /></span>Link evidence <span className="risk-label dangerous">HIGH RISK</span></h3><DetailField label="DOMAIN" value={activitySample.domain} /><DetailField label="REGISTRAR" value={<>{activitySample.registrar} <em>· sample</em></>} /><DetailField label="REGISTERED" value={<>{activitySample.registered} <em>· sample</em></>} /><DetailField label="SIGNAL" value={activitySample.signal} /></div>
      </div>
      <div className="activity-community">{scan && scan.urlHash ? <CommunityVotes urlHash={scan.urlHash} /> : <div className="community-card"><span className="activity-section-icon"><Icon name="globe" size={16} /></span><div><strong>Community verdicts</strong><small>Check a link to read and add community reports.</small></div><Icon name="chevron" size={18} /></div>}</div>
      <button className="outline-button activity-report-button" onClick={() => setPage('forensics')}>Open digital forensics report <Icon name="arrow" size={18} /></button>
    </div>;
  }

  function renderSandbox() {
    const activeJobs = analysisJobs.filter((job) => ['queued', 'running'].includes(job.status)).length;
    const deliveredJobs = analysisJobs.filter((job) => Object.values(job.deliveries || {}).includes('sent')).length;
    const workflow = [
      { icon: 'scan', title: 'Eligibility check', detail: 'Rule score must be over 60; a signed-in account and configured sandbox are required.' },
      { icon: 'globe', title: 'Real-time sandbox run', detail: 'Follow queued, running and completed status as an eligible URL is inspected passively on Linux.' },
      { icon: 'activity', title: 'Evidence capture', detail: 'Collect redirects, contacted hosts, request types, a short timeline and up to four screenshots.' },
      { icon: 'shield', title: 'Private PDF delivery', detail: 'Completed evidence reports are sent privately to linked Telegram or WhatsApp accounts.' },
    ];
    return <div className="page-content library-page">
      <SectionTitle eyebrow="LINK INVESTIGATION" title="Sandbox" />
      <p className="library-intro">Compare Linux sandbox analysis tiers, then follow real-time dynamic URL inspections. Completed reports are delivered privately through your linked Telegram or WhatsApp account.</p>
      <section className="sandbox-service-panel" aria-labelledby="sandbox-service-title">
        <div className="sandbox-service-heading">
          <span className="sandbox-service-mark"><Icon name="globe" size={20} /></span>
          <div><p className="eyebrow">REAL-TIME DYNAMIC ANALYSIS</p><h3 id="sandbox-service-title">Linux sandbox plans &amp; pricing</h3></div>
          <span className="sandbox-service-state"><i /> Example plans</span>
        </div>
        <div className="sandbox-table-wrap" role="region" aria-label="Linux sandbox plans and example price per analysis" tabIndex="0">
          <table className="sandbox-provider-table">
            <thead><tr><th scope="col">Provider</th><th scope="col">Analysis profile</th><th scope="col">Sandbox OS</th><th scope="col">Analysis includes</th><th scope="col">Price / analysis</th></tr></thead>
            <tbody>
              <tr>
                <th scope="row"><strong>Sandbox 1</strong><small>Standard tier</small></th>
                <td><strong>Real-time dynamic analysis</strong><small>Passive URL inspection</small></td>
                <td><strong>Linux</strong><small>Isolated browser session</small></td>
                <td><strong>Core evidence</strong><small>Redirects, page behavior and network activity</small></td>
                <td className="sandbox-price"><strong>₹120</strong><small>per analysis</small></td>
              </tr>
              <tr>
                <th scope="row"><strong>Sandbox 2</strong><small>Advanced tier</small></th>
                <td><strong>Advanced dynamic analysis</strong><small>Expanded passive inspection</small></td>
                <td><strong>Linux</strong><small>Isolated browser session</small></td>
                <td><strong>Extended evidence</strong><small>Detailed redirects, network activity and screenshots</small></td>
                <td className="sandbox-price"><strong>₹250</strong><small>per analysis</small></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="sandbox-service-footer">
          <span><Icon name="shield" size={15} /> Example plans and prices only—not live provider offers. Provider selection and billing are not enabled; eligible scans use the operator-configured connector. Completed reports are sent privately to linked Telegram or WhatsApp accounts.</span>
          <button className="sandbox-service-link" onClick={() => setPage('integrations')}>Manage connected services <Icon name="arrow" size={15} /></button>
        </div>
      </section>
      <section className="sandbox-guide" aria-labelledby="sandbox-process-title">
        <div className="sandbox-guide-heading">
          <div><p className="eyebrow">HOW DYNAMIC ANALYSIS WORKS</p><h3 id="sandbox-process-title">A link inspection, step by step</h3></div>
          <span className="sandbox-process-tag"><i /> Passive only</span>
        </div>
        <ol className="sandbox-flow">
          {workflow.map((step, index) => <li className="sandbox-flow-step" key={step.title}>
            <span className="sandbox-flow-icon"><Icon name={step.icon} size={19} /></span>
            <span className="sandbox-flow-number">0{index + 1}</span>
            <strong>{step.title}</strong>
            <small>{step.detail}</small>
          </li>)}
        </ol>
        <div className="sandbox-guardrail">
          <span className="sandbox-guardrail-icon"><Icon name="lock" size={19} /></span>
          <div><strong>Isolated Linux worker · required deployment control</strong><p>PhishGuard sends scans to the configured external sandbox. Disposable Linux isolation and public-web-only egress must be enforced by that deployment; this app does not receive per-run worker attestation.</p></div>
          <span className="sandbox-environment-badge">Deployment requirement</span>
        </div>
        <div className="sandbox-network-spec">
          <div><span className="sandbox-network-dot allow" /><span><strong>Observe</strong><small>Redirect chain, contacted hostnames, request-type totals, timing and screenshots.</small></span></div>
          <div><span className="sandbox-network-dot block" /><span><strong>Constrain</strong><small>Worker policy must deny loopback, private, link-local and cloud metadata destinations.</small></span></div>
        </div>
        <p className="sandbox-documentation">Network restrictions are deployment controls, not guaranteed by this UI. See the <a href="https://github.com/techworksfusion-code/PhishGuard/blob/main/DYNAMIC_SANDBOX.md" target="_blank" rel="noreferrer">dynamic sandbox specification</a>.</p>
      </section>
      <div className="library-metrics"><span><strong>{analysisJobs.length}</strong><small>Analyses</small></span><span><strong>{activeJobs}</strong><small>In progress</small></span><span><strong>{deliveredJobs}</strong><small>PDF sent</small></span></div>
      <div className="library-heading"><div><p className="eyebrow">YOUR ANALYSES</p><h3>Recent sandbox runs</h3></div><button className="library-refresh" onClick={() => setAnalysisJobsRefresh((value) => value + 1)} disabled={analysisJobsLoading}><Icon name="clock" size={15} /> Refresh</button></div>
      {analysisJobsError && <p className="form-error" role="alert">{analysisJobsError}</p>}
      {analysisJobsLoading && analysisJobs.length === 0 && <p className="empty-state">Loading your sandbox analyses…</p>}
      {!analysisJobsLoading && analysisJobs.length === 0 && !analysisJobsError && <div className="library-empty"><span><Icon name="scan" size={23} /></span><h3>No sandbox analyses yet</h3><p>Scan a suspicious link. Higher-risk links are automatically queued for passive sandbox inspection.</p><button className="primary-button" onClick={() => openTab('scan')}>Scan a link <Icon name="arrow" size={17} /></button></div>}
      <div className="analysis-job-list">{analysisJobs.map((job) => <button className="analysis-job-card" key={job.id} onClick={() => openAnalysisJob(job)}>
        <span className="analysis-job-icon"><Icon name="globe" size={18} /></span><span className="analysis-job-copy"><strong>{job.host}</strong><small>{job.verdict} · Risk score {job.score}/100 · {new Date(job.createdAt).toLocaleString()}</small>{job.status === 'done' && <span className="delivery-status">{Object.entries(job.deliveries || {}).map(([channel, status]) => <span key={channel} className={`delivery-chip ${channel}`}><Icon name={channel === 'telegram' ? 'telegram' : 'whatsapp'} size={13} />{channel}: {status}</span>)}</span>}</span><span className={`job-status ${job.status}`}><i />{job.status}</span><Icon name="chevron" size={18} />
      </button>)}</div>
      <p className="library-privacy"><Icon name="lock" size={15} /> Analysis history is private to your account. Completed PDF reports are delivered through connected services, not stored in a Reports screen.</p>
    </div>;
  }

  function renderProfile() {
    return <div className="page-content profile-page">
      <SectionTitle eyebrow="ACCOUNT" title="Profile" />
      <button className="profile-card" onClick={() => setPage('account')}><span className="profile-avatar">{account.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><span><strong>{account.name}</strong><small>{account.email}</small></span><Icon name="chevron" /></button>
      <div className="content-section"><h3>YOUR APP</h3>{[
        ['protection', 'Protection settings', 'shield'],
        ['notifications', 'Notifications', 'bell'],
        ['privacy', 'Privacy', 'lock'],
        ['integrations', 'Connected services', 'message'],
        ['subscription', 'Subscription', 'card'],
      ].map(([key, label, icon]) => <button className="settings-link" key={key} onClick={() => setPage(key)}><span className="settings-icon"><Icon name={icon} size={18} /></span><strong>{label}</strong><Icon name="chevron" size={18} /></button>)}</div>
      <div className="content-section"><h3>SUPPORT</h3><button className="settings-link" onClick={() => setPage('support')}><span className="settings-icon"><Icon name="help" size={18} /></span><strong>Help center</strong><Icon name="chevron" size={18} /></button><button className="settings-link" onClick={() => openTab('activity')}><span className="settings-icon"><Icon name="flag" size={18} /></span><strong>Report a scam</strong><Icon name="chevron" size={18} /></button></div>
      <div className="content-section appearance-section"><h3>APPEARANCE</h3><div className="toggle-row"><span><strong>Dark mode</strong><small>Use a darker palette across PhishGuard.</small></span><Toggle label="Dark mode" checked={theme === 'dark'} onChange={(value) => setTheme(value ? 'dark' : 'light')} /></div></div>
      <div className="profile-footer"><Brand /><span>Version 1.0.0</span></div>
    </div>;
  }

  function renderSettingPage() {
    const configs = {
      protection: { title: 'Protection settings', intro: "You're all set.", caption: 'Your messages are being checked for threats.', groups: [{ heading: 'MESSAGE PROTECTION', rows: [['detection', 'Scam detection', 'Identify suspicious texts'], ['links', 'Block risky links', 'Warn before opening unsafe links'], ['unknown', 'Filter unknown senders', 'Keep unfamiliar numbers separate']] }, { heading: 'ADVANCED', rows: [['realtime', 'Real-time scanning', 'Check messages as they arrive']] }] },
      notifications: { title: 'Notifications', intro: 'Only the alerts that matter.', caption: "Choose what you want to hear about. You're always in control.", groups: [{ heading: 'SAFETY ALERTS', rows: [['scamAlerts', 'Scam alerts', 'When a suspicious message arrives'], ['blockedAlerts', 'Blocked messages', 'When a threat is stopped']] }] },
      privacy: { title: 'Privacy', intro: 'Your data. Your rules.', caption: "Privacy isn't an extra feature. It's how PhishGuard works.", groups: [{ heading: 'DATA CONTROLS', rows: [['privateAnalysis', 'Private threat analysis', 'On-device rules plus a one-shot AI check'], ['anonymousSharing', 'Anonymous threat sharing', 'Help protect others without sharing identity']] }] },
    };
    const setting = configs[page];
    if (setting) return <div className="page-content setting-page"><button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> {setting.title}</button><div className="setting-hero"><Icon name={page === 'privacy' ? 'lock' : 'shield'} size={34} /><h2>{setting.intro}</h2><p>{setting.caption}</p></div>{setting.groups.map((group) => <div className="setting-group" key={group.heading}><h3>{group.heading}</h3>{group.rows.map(([key, label, caption], index) => {
        const isGuardToggle = key === 'realtime';
        const checked = isGuardToggle && guard.available ? guard.enabled : settings[key];
        return <div className="toggle-row" key={`${label}-${index}`}><span><strong>{label}</strong><small>{isGuardToggle && !guard.available ? `${caption} · Android app only` : caption}</small></span><Toggle label={label} checked={checked} onChange={(value) => { if (isGuardToggle) { toggleRealtime(value); } else { setSettings((current) => ({ ...current, [key]: value })); } }} /></div>;
      })}</div>)}{page === 'protection' && guard.available && <div className="setting-group"><h3>BLOCKED MESSAGES</h3><p className="guard-count-line">{guard.smsPermission ? `${guard.quarantineCount} messages quarantined on this device${guard.blockedCount ? ` · ${guard.blockedCount} senders blocked` : ''}` : 'SMS permission is off. Turn on real-time scanning to check incoming messages.'}</p>{!guard.smsPermission && <button className="primary-button" onClick={async () => { try { await requestGuardPermissions(); await refreshGuardState(); } catch { /* user can retry */ } }}>Allow SMS access</button>}<button className="outline-button" onClick={async () => { await refreshGuardState(); setPage('blocked'); }}>View blocked messages <Icon name="arrow" size={18} /></button></div>}{page === 'protection' && guard.available && <div className="setting-group"><h3>TEST WITHOUT ANOTHER PHONE</h3><p className="guard-count-line">Runs the exact native pipeline (rules → Gemini → notification → quarantine) with a simulated sender.</p><div className="guard-test-actions"><button onClick={() => runGuardTest('scam')}>Send test scam alert</button><button onClick={() => runGuardTest('safe')}>Send test safe OTP</button></div>{guardTestResult && <p className="guard-test-result" role="status">{guardTestResult}</p>}</div>}{guardBusy && <p className="sample-data-banner"><Icon name="shield" size={15} /> Updating protection…</p>}{error && <p className="form-error" role="alert">{error}</p>}<p className="privacy-note"><Icon name="lock" size={14} /> The inbox list stays on your phone; analysis text is never stored.</p></div>;
    if (page === 'subscription') return <div className="page-content"><button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> Subscription</button><p className="subheading">A simple look at what an expanded plan could include.</p><div className="plan-card"><small>CURRENT PLAN</small><strong>Essential <span>ACTIVE</span></strong><p>Core message and link checks</p></div><h3 className="section-label">PhishGuard Plus</h3>{['Deeper protection', 'Detailed link investigations', 'Domain and registrar context', 'Extended activity history'].map((item) => <div className="plan-feature" key={item}><Icon name="check" size={17} />{item}</div>)}<p className="sample-note">Concept only · no price or billing is available.</p><button className="disabled-button" disabled>Coming soon</button></div>;
    if (page === 'account') return <div className="page-content"><button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> Account</button><div className="setting-hero"><span className="profile-avatar large">{account.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><h2>{account.name}</h2><p>{account.email}</p></div><button className="outline-button sign-out-button" onClick={async () => { await logout(); setAuthStage('welcome'); }}>Sign out</button><p className="inbox-privacy">Your account is managed by the PhishGuard backend.</p></div>;
    if (page === 'support') return <div className="page-content"><button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> Support</button><SectionTitle title="How can we help?" /><div className="support-card"><Icon name="help" /><strong>Stay safe online</strong><p>Never open unexpected links or share passwords and OTPs over messages.</p></div></div>;
    return renderActivity();
  }

  function renderIntegrationsPage() {
    const telegramConnected = Boolean(integrationStatus?.telegram?.connected);
    const whatsappConnected = Boolean(integrationStatus?.whatsapp?.connected);
    const telegramAvailable = Boolean(integrationStatus?.telegram?.available);
    const whatsappAvailable = Boolean(integrationStatus?.whatsapp?.available);
    return <div className="page-content setting-page integrations-page">
      <button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> Profile</button>
      <header className="integrations-header">
        <span className="integrations-kicker"><Icon name="lock" size={14} /> PRIVATE REPORT DELIVERY</span>
        <h1>Connected<br />services<span className="brand-dot">.</span></h1>
        <p>Choose where PhishGuard sends your completed dynamic analysis reports.</p>
      </header>
      <div className="integration-cards">
      <article className="integration-card telegram-card">
        <div className="integration-card-top">
          <span className="integration-brand telegram-brand"><Icon name="telegram" size={28} /></span>
          <span className={`connection-state ${telegramConnected ? 'connected' : ''}`}><i />{integrationLoading ? 'Checking' : telegramConnected ? 'Connected' : integrationStatus && !telegramAvailable ? 'Not configured' : 'Not connected'}</span>
        </div>
        <div className="integration-card-copy"><h2>Telegram</h2><p>{telegramAvailable ? 'Get the full PDF report delivered straight to your Telegram chat.' : 'Telegram delivery will be available when the PhishGuard bot is configured.'}</p></div>
        <div className="integration-card-foot">
          {telegramConnected
            ? <button className="integration-button disconnect" disabled={integrationBusy} onClick={() => disconnectIntegration('telegram')}>Disconnect <Icon name="close" size={16} /></button>
            : <button className="integration-button telegram-action" disabled={integrationBusy || integrationLoading || !telegramAvailable} onClick={() => connectIntegration('telegram')}>{telegramAvailable ? 'Connect Telegram' : 'Unavailable'} <Icon name="arrow" size={16} /></button>}
        </div>
      </article>
      <article className="integration-card whatsapp-card">
        <div className="integration-card-top">
          <span className="integration-brand whatsapp-brand"><Icon name="whatsapp" size={28} /></span>
          <span className={`connection-state ${whatsappConnected ? 'connected' : ''}`}><i />{integrationLoading ? 'Checking' : whatsappConnected ? 'Connected' : integrationStatus && !whatsappAvailable ? 'Not configured' : 'Not connected'}</span>
        </div>
        <div className="integration-card-copy"><h2>WhatsApp</h2><p>{whatsappAvailable ? 'Opt in with a one-time code. Reports arrive as secure PDF attachments.' : 'WhatsApp delivery will be available when the PhishGuard team account is configured.'}</p></div>
        {integrationStatus?.whatsapp?.publicNumber && <div className="team-number"><span>PHISHGUARD TEAM</span><strong>{integrationStatus.whatsapp.publicNumber}</strong></div>}
        <div className="integration-card-foot">
          {whatsappConnected
            ? <button className="integration-button disconnect" disabled={integrationBusy} onClick={() => disconnectIntegration('whatsapp')}>Disconnect <Icon name="close" size={16} /></button>
            : <button className="integration-button whatsapp-action" disabled={integrationBusy || integrationLoading || !whatsappAvailable} onClick={() => connectIntegration('whatsapp')}>{whatsappAvailable ? 'Connect WhatsApp' : 'Unavailable'} <Icon name="arrow" size={16} /></button>}
        </div>
      </article>
      </div>
      {integrationCode && <div className="integration-code-card">
        <span className={`integration-brand ${integrationCode.channel === 'telegram' ? 'telegram-brand' : 'whatsapp-brand'}`}><Icon name={integrationCode.channel === 'telegram' ? 'telegram' : 'whatsapp'} size={23} /></span>
        <div><strong>Your one-time link code</strong><p>{integrationCode.instructions}</p><small>Expires in 10 minutes. Only send it to the PhishGuard bot or team account.</small>
          {integrationCode.channel === 'telegram' && integrationCode.botUsername && <a className="integration-open-link" href={`https://t.me/${encodeURIComponent(integrationCode.botUsername)}?start=${encodeURIComponent(integrationCode.code)}`} target="_blank" rel="noopener noreferrer">Open Telegram <Icon name="arrow" size={14} /></a>}
          {integrationCode.channel === 'whatsapp' && integrationCode.publicNumber && <a className="integration-open-link" href={`https://wa.me/${String(integrationCode.publicNumber).replace(/\D/g, '')}?text=${encodeURIComponent(`CONNECT ${integrationCode.code}`)}`} target="_blank" rel="noreferrer">Open WhatsApp <Icon name="arrow" size={14} /></a>}
        </div>
        <code>{integrationCode.code}</code>
      </div>}
      {integrationMessage && <p className="integration-message" role="status"><Icon name="shield" size={16} />{integrationMessage}</p>}
      {!integrationLoading && !integrationStatus && <button className="integration-retry" onClick={async () => {
        setIntegrationLoading(true);
        setIntegrationMessage('');
        try {
          setIntegrationStatus(await getIntegrations());
        } catch (statusError) {
          setIntegrationMessage(statusError?.message || 'Could not load connected services.');
        } finally {
          setIntegrationLoading(false);
        }
      }}>Try loading again</button>}
      <div className="integration-privacy"><span><Icon name="lock" size={17} /></span><p><strong>You’re in control</strong><small>Reports are only delivered to services you connect. Disconnect any time.</small></p></div>
    </div>;
  }

  function renderMessageDetail() {
    if (!selectedMessage) return renderInbox();
    const message = selectedMessage;
    if (page === 'conversation') return <div className="page-content conversation-page"><button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> {message.sender}</button><p className="conversation-date">TODAY, {message.time} AM</p><div className="chat-bubble">{message.text}</div><div className="chat-bubble outgoing">Thanks, got it.</div><div className="safe-conversation"><Icon name="shield" size={16} /> No risks detected in this conversation</div><div className="fake-composer">Write a message... <span><Icon name="arrow" size={18} /></span></div></div>;
    const title = page === 'message-details' ? 'Message details' : 'Blocked sender';
    return <div className="page-content message-details"><button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> {title}</button><div className={`detail-alert ${page === 'blocked-details' ? 'danger' : 'safe'}`}><span className="result-icon"><Icon name={page === 'blocked-details' ? 'alert' : 'shield'} size={30} /></span><p className="eyebrow">{page === 'blocked-details' ? 'HIGH RISK DETECTED' : 'SAFETY CHECK COMPLETE'}</p><h2>{page === 'blocked-details' ? 'Pause before you tap.' : 'Looks safe to us.'}</h2><p>{page === 'blocked-details' ? 'This message shows signs of a phishing attempt.' : 'No suspicious patterns were found in this message.'}</p></div><div className="content-section"><h3>{page === 'blocked-details' ? 'Flagged message' : 'Message'}</h3><div className="captured-message"><strong>{message.sender}</strong><p>{message.text}</p><small>Today · {message.time}</small></div></div><div className="content-section"><h3>What we checked</h3>{['Sender identity', 'Suspicious links', 'Language patterns'].map((item) => <div className="signal-row" key={item}><Icon name="check" size={18} /><strong>{item}</strong></div>)}</div><button className="primary-button" onClick={() => openTab('inbox')}>Back to inbox <Icon name="arrow" size={18} /></button></div>;
  }

  function renderBlocked() {
    return <div className="page-content">
      <button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> Blocked messages</button>
      <SectionTitle eyebrow="REAL-TIME PROTECTION" title="Quarantined SMS" />
      <p className="subheading">Dangerous messages caught on this device. Open one to see exactly what the AI and rules found.</p>
      {!guard.available && <p className="sample-data-banner"><Icon name="shield" size={15} /> Quarantine is available in the PhishGuard Android app.</p>}
      {guard.available && !guard.smsPermission && <button className="primary-button" onClick={async () => { try { await requestGuardPermissions(); await refreshGuardState(); } catch { /* retry */ } }}>Allow SMS access</button>}
      <div className="guard-list">
        {quarantine.map((item) => {
          const findings = Array.isArray(item.signals) ? item.signals.length : 0;
          return <article className="guard-item" key={item.id}>
            <div className="guard-item-head"><strong>{item.sender || 'Unknown sender'}</strong><span className={`risk-label ${item.verdict === 'Dangerous' ? 'dangerous' : 'suspicious'}`}>{item.verdict}</span></div>
            <p>{item.body}</p>
            <small>{item.score}/100 · {item.ai === 'ok' ? 'AI + rules' : item.ai === 'pending' ? 'Checking AI…' : 'On-device rules'} · {findings ? `${findings} findings` : 'Analysis pending'}{item.createdAt ? ` · ${new Date(item.createdAt).toLocaleString()}` : ''}</small>
            <button className="guard-analysis-button" onClick={() => openAlertDetails(item)}><Icon name="scan" size={16} /> View full analysis</button>
            <div className="guard-item-actions">
              <button onClick={() => restoreQuarantined(item.id)}>Restore &amp; unblock</button>
              <button onClick={() => removeQuarantined(item.id)}>Delete</button>
            </div>
          </article>;
        })}
        {guard.available && quarantine.length === 0 && <p className="empty-state">No blocked messages yet. Incoming SMS is checked automatically when real-time protection is on.</p>}
      </div>
    </div>;
  }

  function renderAlertDetails() {
    const alert = selectedAlert;
    if (!alert) return renderBlocked();

    const dangerous = alert.verdict === 'Dangerous';
    const score = Math.min(100, Math.max(0, Number(alert.score) || 0));
    const signals = Array.isArray(alert.signals) ? alert.signals : [];
    const aiSignals = signals.filter((signal) => signal && signal.source === 'ai');
    const linkSignals = signals.filter((signal) => signal && signal.link);
    const ruleSignals = signals.filter((signal) => signal && signal.source !== 'ai' && signal.source !== 'system' && !signal.link);
    const systemSignals = signals.filter((signal) => signal && signal.source === 'system');
    const storedLinks = Array.isArray(alert.links) ? alert.links.filter(Boolean) : [];
    const links = storedLinks.length ? storedLinks : extractLinksFromBody(alert.body);
    const inQuarantine = quarantine.some((entry) => entry.id === alert.id);

    return <div className="page-content alert-report">
      <button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> {inQuarantine ? 'Blocked messages' : 'Back'}</button>

      <div className={`report-hero ${dangerous ? 'dangerous' : 'suspicious'}`}>
        <div className="report-hero-top">
          <span className="report-shield"><Icon name={dangerous ? 'alert' : 'shield'} size={26} /></span>
          <div className="report-identity"><p className="eyebrow">FULL SMS ANALYSIS</p><h2>{dangerous ? 'Scam message blocked' : 'Suspicious message'}</h2><small>From {alert.sender || 'Unknown sender'}</small></div>
          <strong className="report-score">{score}<small>/100</small></strong>
        </div>
        <div className="score-track"><i style={{ width: `${score}%` }} /></div>
        <div className="report-meta">
          <span className={`risk-label ${dangerous ? 'dangerous' : 'suspicious'}`}>{alert.verdict}</span>
          <span>{alert.ai === 'ok' ? 'AI + rules' : alert.ai === 'pending' ? 'Checking AI…' : 'On-device rules'}</span>
          {typeof alert.ruleScore === 'number' && <span>Rules {alert.ruleScore}</span>}
          {typeof alert.aiScore === 'number' && <span>AI {alert.aiScore}</span>}
        </div>
      </div>

      <div className="content-section"><h3>Flagged message</h3><div className="captured-message"><strong>{alert.sender || 'Unknown sender'}</strong><p>{alert.body}</p><small>{alert.createdAt ? new Date(alert.createdAt).toLocaleString() : 'Just now'}</small></div></div>

      {links.length > 0 && <div className="content-section"><h3>Links found <span className="report-count">{links.length}</span></h3><div className="report-link-list">
        {links.map((link) => {
          const host = hostOfLink(link);
          const hostSignals = linkSignals.filter((signal) => {
            if (!signal.link) return false;
            if (signal.link === host || signal.link === link) return true;
            try { return new URL(signal.link).hostname === host; } catch { return false; }
          });
          return <div className="report-link" key={link}>
            <div className="report-link-head"><span className="report-link-icon"><Icon name="link" size={15} /></span><strong>{host}</strong></div>
            <code>{link}</code>
            {hostSignals.length > 0 && <div className="report-link-signals">{hostSignals.map((signal, index) => <ReportSignal key={`link-${index}`} signal={signal} />)}</div>}
          </div>;
        })}
      </div></div>}

      <div className="content-section"><h3>What the AI found {aiSignals.length > 0 && <span className="report-count">{aiSignals.length}</span>}</h3>
        {aiSignals.length > 0
          ? <div className="report-signals">{aiSignals.map((signal, index) => <ReportSignal key={`ai-${index}`} signal={signal} />)}</div>
          : <p className="report-empty">{alert.ai === 'ok' ? 'The AI check added no extra findings beyond the rules.' : 'AI analysis was unavailable for this message — showing the on-device rules.'}</p>}
      </div>

      <div className="content-section"><h3>Message rules that fired {ruleSignals.length > 0 && <span className="report-count">{ruleSignals.length}</span>}</h3>
        {ruleSignals.length > 0
          ? <div className="report-signals">{ruleSignals.map((signal, index) => <ReportSignal key={`rule-${index}`} signal={signal} />)}</div>
          : <p className="report-empty">No keyword or wording rules matched.</p>}
      </div>

      {systemSignals.length > 0 && <div className="content-section"><h3>Notes</h3><div className="report-signals">{systemSignals.map((signal, index) => <ReportSignal key={`system-${index}`} signal={signal} />)}</div></div>}

      {!inQuarantine && <p className="report-note"><Icon name="shield" size={15} /> This message was flagged for review but was not quarantined. Suspicious messages are never blocked automatically.</p>}

      <div className="report-actions">
        {inQuarantine
          ? <>
            <button className="primary-button" onClick={async () => { await restoreQuarantined(alert.id); setSelectedAlert(null); setPage(''); }}>Restore &amp; unblock</button>
            <button className="outline-button" onClick={async () => { await removeQuarantined(alert.id); setSelectedAlert(null); setPage(''); }}>Delete message</button>
          </>
          : <button className="primary-button" onClick={() => { setSelectedAlert(null); setPage(''); }}>Close report</button>}
      </div>
      <p className="report-footnote"><Icon name="lock" size={14} /> The message body stays on this device. The server stores only the verdict, sender hash and link count.</p>
    </div>;
  }

  function renderPage() {
    if (page === 'scan-result') return renderScanResult();
    if (page === 'blocked') return renderBlocked();
    if (page === 'alert-details') return renderAlertDetails();
    if (page === 'integrations') return renderIntegrationsPage();
    if (['protection', 'notifications', 'privacy', 'subscription', 'account', 'support'].includes(page)) return renderSettingPage();
    if (['message-details', 'blocked-details', 'conversation'].includes(page)) return renderMessageDetail();
    if (page === 'forensics') return <Forensics onBack={goBack} scan={scan} />;
    if (page) return <div className="page-content"><button className="back-link" onClick={() => setPage('')}><Icon name="back" size={18} /> Back</button><SectionTitle title={page === 'notifications' ? 'Notifications' : 'Your activity'} /></div>;
    if (tab === 'home') return renderHome();
    if (tab === 'inbox') return renderInbox();
    if (tab === 'scan') return renderScan();
    if (tab === 'sandbox') return renderSandbox();
    if (tab === 'activity') return renderActivity();
    return renderProfile();
  }

  const topTab = navItems.some((item) => item.id === tab);
  return <main className="app-shell">
    <aside className="desktop-sidebar">
      <Brand />
      <p className="sidebar-caption">YOUR PROTECTION</p>
      {navItems.map((item) => <button key={item.id} className={`side-nav-item ${topTab && tab === item.id && !page ? 'selected' : ''}`} onClick={() => openTab(item.id)}><Icon name={item.icon} size={19} />{item.label}</button>)}
      <div className="sidebar-spacer" />
      <button className={`side-nav-item ${!topTab ? 'selected' : ''}`} onClick={() => openTab('profile')}><Icon name="user" size={19} />Profile</button>
      <div className="sidebar-protection"><Icon name="shield" /><strong>Protection active</strong><small>You're covered around the clock.</small></div>
      <div className="sidebar-user"><span className="profile-avatar small">{account.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><span><strong>{account.name}</strong><small>Personal account</small></span><Icon name="more" /></div>
    </aside>
    <div className="app-main">
      <header className="desktop-topbar"><Brand compact /><span className="topbar-status"><i /> Protection active</span><button className="icon-button" aria-label="Open profile" onClick={() => openTab('profile')}><Icon name="user" /></button></header>
      {guardAlert && <div className={`guard-alert-banner ${guardAlert.verdict === 'Dangerous' ? 'danger' : 'warn'}`}>
        <span className="guard-alert-icon"><Icon name="alert" size={18} /></span>
        <span><strong>{guardAlert.verdict === 'Dangerous' ? 'Scam message blocked' : 'Suspicious message detected'}</strong><small>{guardAlert.sender || 'Unknown sender'} · {guardAlert.score}/100 · {guardAlert.ai === 'ok' ? 'AI verified' : 'On-device rules'}</small></span>
        <button onClick={() => { const item = quarantine.find((entry) => entry.id === guardAlert.id) || guardAlert; dismissGuardAlert(); openAlertDetails(item); }}>View</button>
        <button className="guard-alert-close" aria-label="Dismiss alert" onClick={dismissGuardAlert}>×</button>
      </div>}
      <div className="app-scroll" key={`${tab}-${page}`}>{renderPage()}</div>
      <nav className="bottom-nav" aria-label="Primary navigation">{[...navItems, { id: 'profile', label: 'Profile', icon: 'user' }].map((item) => <button key={item.id} className={`${tab === item.id && !page ? 'active' : ''}`} onClick={() => openTab(item.id)}><Icon name={item.icon} size={20} /><span>{item.label}</span></button>)}</nav>
      <div className="home-indicator" />
    </div>
    <aside className="desktop-aside"><div className="aside-card"><span className="aside-icon"><Icon name="shield" size={23} /></span><p className="eyebrow">A LITTLE PEACE OF MIND</p><h2>Good messages in.<br />Bad actors out.</h2><p>PhishGuard checks links and messages for signs of scams, before you tap.</p><button className="text-action" onClick={() => openTab('scan')}>Check a link <Icon name="arrow" size={16} /></button></div><div className="aside-footnote"><Icon name="lock" size={15} /> Your messages stay on your device.</div></aside>
  </main>;
}

function DetailField({ label, value }) {
  return <div className="detail-field"><span>{label}</span><strong>{value}</strong></div>;
}

function CommunityVotes({ urlHash }) {
  const [stats, setStats] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!urlHash) return undefined;
    let active = true;
    setStats(null);
    setHidden(false);
    setError('');

    getLinkSummary(urlHash)
      .then((payload) => {
        if (active) {
          setStats({ dangerous: payload.dangerous, safe: payload.safe, my: payload.my || null });
        }
      })
      .catch(() => {
        // Unknown link (not scanned yet) or network issue — card stays hidden.
        if (active) setHidden(true);
      });

    return () => { active = false; };
  }, [urlHash]);

  async function vote(choice) {
    setError('');
    setBusy(true);
    try {
      const payload = await voteLink(urlHash, choice);
      setStats({ dangerous: payload.dangerous, safe: payload.safe, my: payload.my || null });
    } catch (err) {
      setError(/credentials|auth/i.test(err?.message || '') ? 'Sign in to add your verdict.' : (err?.message || 'Could not submit your verdict.'));
    } finally {
      setBusy(false);
    }
  }

  if (!urlHash || hidden) return null;

  const total = stats ? stats.dangerous + stats.safe : null;
  return (
    <div className="community-card community-card-real">
      <div>
        <strong>{total ? `${stats.dangerous} scam · ${stats.safe} safe` : 'No community verdicts yet'}</strong>
        <small>Community verdicts for this link{stats && stats.my ? ` · yours: ${stats.my}` : ''}</small>
        {error && <small className="vote-error" role="alert">{error}</small>}
      </div>
      <div className="vote-row">
        <button disabled={busy || (stats && stats.my === 'dangerous')} className={stats && stats.my === 'dangerous' ? 'voted' : ''} onClick={() => vote('dangerous')}>
          {stats && stats.my === 'dangerous' ? '✓ Reported' : 'Scam'}
        </button>
        <button disabled={busy || (stats && stats.my === 'safe')} className={stats && stats.my === 'safe' ? 'voted safe' : ''} onClick={() => vote('safe')}>
          {stats && stats.my === 'safe' ? '✓ Marked safe' : 'Safe'}
        </button>
      </div>
    </div>
  );
}

function Forensics({ onBack, scan }) {
  const [storyStep, setStoryStep] = useState(0);
  const story = [
    { title: 'A message arrives', detail: 'A text claims the recipient account is locked and creates pressure to act immediately.' },
    { title: 'A link is inspected', detail: 'The address uses account-support language on a domain that does not match an official service.' },
    { title: 'A warning is shown', detail: 'PhishGuard highlights the signals and recommends not opening the link or sharing credentials.' },
  ];
  const signals = [
    { title: 'Lookalike domain', description: 'Uses account-support language to imitate a trusted service.', strength: 88 },
    { title: 'Credential request', description: 'The message asks for immediate identity verification.', strength: 72 },
    { title: 'Sender mismatch', description: 'The sender is not verified in this sample case.', strength: 56 },
  ];
  const reactions = [
    { label: 'Suspicious', count: 68, percent: 68, className: 'reaction-suspicious' },
    { label: 'Not sure', count: 21, percent: 21, className: 'reaction-unsure' },
    { label: 'Looks safe', count: 11, percent: 11, className: 'reaction-safe' },
  ];
  const experiences = [
    { initials: 'R', role: 'Student · sample response', quote: 'The urgent account warning made me pause. I would check with the bank using its official app.' },
    { initials: 'P', role: 'Parent · sample response', quote: 'The link name looked official at first, but the domain did not seem familiar.' },
    { initials: 'S', role: 'Older adult · sample response', quote: 'I was unsure what to do next. A clear warning helped me avoid tapping the link.' },
  ];

  return <div className="page-content forensics-page">
    <button className="back-link" onClick={onBack}><Icon name="back" size={18} /> Digital forensics</button>
    <div className="forensics-heading"><span className="forensics-kicker"><Icon name="scan" size={14} /> DIGITAL FORENSICS <i /> SAMPLE CASE SM-0241</span><h2 className="forensics-title">Link investigation<span className="brand-dot">.</span></h2><p>Evidence-led breakdown of the captured message, its link and the signals behind this sample verdict.</p></div>
    <div className="forensic-alert"><Icon name="alert" /><span><strong>Likely phishing attempt</strong><small>Captured by AI monitoring system · sample</small></span><strong>HIGH RISK</strong></div>

    <section className="forensic-score-card" aria-label="Illustrative risk score">
      <div className="forensic-score-copy"><p className="eyebrow">SAMPLE RISK SCORE</p><strong>86<span>/100</span></strong><small>Elevated risk in this example case</small></div>
      <div className="risk-gauge" role="img" aria-label="Illustrative sample risk score: 86 out of 100">
        <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="gauge-track" cx="60" cy="60" r="48" /><circle className="gauge-value" cx="60" cy="60" r="48" /></svg>
        <span className="risk-gauge-mark" aria-hidden="true">!</span>
      </div>
    </section>
    <p className="chart-caption">Illustrative score and signals for this sample case, not a live scan result.</p>

    <section className="forensic-story">
      <div className="forensic-section-heading"><div><p className="eyebrow">THE STORY</p><h3>How this warning unfolded</h3></div></div>
      <div className="story-steps" role="tablist" aria-label="Investigation story steps">
        {story.map((item, index) => <button key={item.title} className={`story-step ${storyStep === index ? 'selected' : ''}`} role="tab" aria-selected={storyStep === index} onClick={() => setStoryStep(index)}><span>{index + 1}</span><small>{item.title}</small></button>)}
      </div>
        <div className="story-panel" role="tabpanel" key={storyStep}><span className="story-panel-icon"><Icon name={storyStep === 0 ? 'message' : storyStep === 1 ? 'link' : 'shield'} /></span><div><strong>{story[storyStep].title}</strong><p>{story[storyStep].detail}</p></div></div>
    </section>

    <section className="forensic-chart">
      <div className="forensic-section-heading"><div><p className="eyebrow">SIGNAL BREAKDOWN</p><h3>What stood out</h3></div></div>
      <div className="signal-chart">
        {signals.map((signal, index) => <div className="chart-row" key={signal.title} style={{ '--bar-width': `${signal.strength}%`, '--bar-delay': `${index * 130}ms` }}><div className="chart-row-label"><strong>{signal.title}</strong><span>{signal.strength}</span></div><div className="chart-track"><span /></div><small>{signal.description}</small></div>)}
      </div>
    </section>

    <section className="people-experiences">
      <div className="forensic-section-heading"><div><p className="eyebrow">ILLUSTRATIVE REACTIONS</p><h3>How people might react</h3></div></div>
      <p className="chart-caption chart-intro">Example reactions for discussion, not verified community votes.</p>
      <div className="reaction-chart" role="img" aria-label="Illustrative sample of 100 reactions: 68 suspicious, 21 unsure, 11 looks safe">
        {reactions.map((reaction) => <div className="reaction-row" key={reaction.label}>
          <div className="reaction-label"><strong>{reaction.label}</strong><span>{reaction.count}%</span></div>
          <div className="reaction-track"><span className={reaction.className} style={{ '--reaction-width': `${reaction.percent}%` }} /></div>
        </div>)}
      </div>
      <p className="reaction-total">Example dataset: 100 fictional responses · not verified community data</p>
      <div className="experience-list">
        {experiences.map((experience) => <article className="experience-card" key={experience.initials}>
          <span className="experience-avatar">{experience.initials}</span>
          <div><strong>{experience.role}</strong><p>“{experience.quote}”</p></div>
        </article>)}
      </div>
    </section>

    <div className="content-section"><h3>Domain intelligence</h3><DetailField label="DOMAIN" value={activitySample.domain} /><DetailField label="REGISTRAR" value={<>{activitySample.registrar} <em>· sample</em></>} /><DetailField label="REGISTERED" value={<>{activitySample.registered} <em>· sample</em></>} /><DetailField label="SIGNAL" value={activitySample.signal} /></div>
    <section className="forensic-next-steps"><span className="activity-section-icon"><Icon name="shield" size={17} /></span><div><h3>Recommended next steps</h3><ul><li>Don’t open the link or enter account details.</li><li>Verify the message using the service’s official app or website.</li><li>Report and block the sender if the message is unsolicited.</li></ul></div></section>
    {scan && scan.urlHash ? <CommunityVotes urlHash={scan.urlHash} /> : <div className="community-card"><div><strong>Community verdicts live on scan results</strong><small>Check a link to read and add community reports.</small></div></div>}
    <p className="sample-note">This digital forensics report is illustrative sample content.</p>
    <button className="outline-button" onClick={onBack}>Back to activity <Icon name="back" size={18} /></button>
  </div>;
}
