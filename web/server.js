// NexHire — Open-Source Job Hunter, Fit Scorer & ATS Resume Studio
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildExtensionZip } from './pack_extension.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Load .env without external dependencies
function loadEnvFiles() {
  [path.join(ROOT_DIR, '.env'), path.join(__dirname, '.env')].forEach(envFile => {
    if (!fs.existsSync(envFile)) return;
    try {
      const content = fs.readFileSync(envFile, 'utf8');
      content.split(/\r?\n/).forEach(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        const eq = trimmed.indexOf('=');
        if (eq > 0) {
          const k = trimmed.slice(0, eq).trim();
          let v = trimmed.slice(eq + 1).trim();
          if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
            v = v.slice(1, -1);
          }
          if (!process.env[k]) process.env[k] = v;
        }
      });
    } catch {}
  });
}

// Bootstrap local profile and tracker from safe .example templates on first run
function bootstrapWorkspaceFiles() {
  const dataDir = path.join(ROOT_DIR, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  const profPath = path.join(ROOT_DIR, 'candidate_profile.json');
  const profExample = path.join(ROOT_DIR, 'candidate_profile.example.json');
  if (!fs.existsSync(profPath) && fs.existsSync(profExample)) {
    fs.copyFileSync(profExample, profPath);
  }

  const trackerPath = path.join(ROOT_DIR, 'job_search_tracker.csv');
  const trackerExample = path.join(ROOT_DIR, 'job_search_tracker.example.csv');
  if (!fs.existsSync(trackerPath)) {
    if (fs.existsSync(trackerExample)) {
      fs.copyFileSync(trackerExample, trackerPath);
    } else {
      fs.writeFileSync(
        trackerPath,
        '"date","company","sector","role","employment_type","source","status","contact","match_score","notes","next_action","follow_up_date","posting_url","outcome_notes"\n',
        'utf8'
      );
    }
  }
}

loadEnvFiles();

const PORT = Number(process.env.PORT) || 3000;
const SEARCH_URL = 'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search';
const DETAIL_URL = 'https://www.linkedin.com/jobs-guest/jobs/api/jobPosting';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// In-memory store for scanned and custom-evaluated jobs during runtime
const customJobsStore = new Map();

// Settings Management (Gemini + Local Ollama + Provider selection)
function getSettingsPath() {
  return path.join(ROOT_DIR, 'data', 'settings.json');
}

export function loadSettings() {
  const defaults = {
    aiProvider: process.env.AI_PROVIDER || 'auto',
    geminiApiKey: (process.env.GEMINI_API_KEYS?.split(',')[0] || process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    ollamaUrl: process.env.OLLAMA_URL || 'http://localhost:11434',
    ollamaModel: process.env.OLLAMA_MODEL || 'llama3.2'
  };
  try {
    const p = getSettingsPath();
    if (fs.existsSync(p)) {
      const saved = JSON.parse(fs.readFileSync(p, 'utf8'));
      return {
        ...defaults,
        ...saved,
        geminiApiKey: saved.geminiApiKey || defaults.geminiApiKey
      };
    }
  } catch {}
  return defaults;
}

function saveSettings(next) {
  const dataDir = path.join(ROOT_DIR, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const current = loadSettings();
  const merged = {
    aiProvider: next.aiProvider || current.aiProvider || 'auto',
    geminiApiKey: next.geminiApiKey !== undefined ? String(next.geminiApiKey).trim() : current.geminiApiKey,
    geminiModel: next.geminiModel ? String(next.geminiModel).trim() : current.geminiModel,
    ollamaUrl: next.ollamaUrl ? String(next.ollamaUrl).trim().replace(/\/$/, '') : current.ollamaUrl,
    ollamaModel: next.ollamaModel ? String(next.ollamaModel).trim() : current.ollamaModel
  };
  fs.writeFileSync(getSettingsPath(), JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

// HTML Helpers
export function decodeHtmlEntities(text) {
  if (!text) return '';
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html) {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function clean(html) {
  return decodeHtmlEntities(stripTags(html));
}

function htmlToReadableText(html) {
  if (!html) return '';
  return decodeHtmlEntities(
    html
      .replace(/<\/(p|li|div|h\d|br)\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

function extractDivContent(html, className) {
  const escaped = className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const openRe = new RegExp(`<div[^>]*class="[^"]*${escaped}[^"]*"[^>]*>`, 'i');
  const open = openRe.exec(html);
  if (!open) return null;

  let i = open.index + open[0].length;
  let depth = 1;
  while (depth > 0 && i < html.length) {
    const nextOpen = html.indexOf('<div', i);
    const nextClose = html.indexOf('</div>', i);
    if (nextClose === -1) return null;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth++;
      i = nextOpen + 4;
    } else {
      depth--;
      i = nextClose + 6;
    }
  }
  return html.slice(open.index + open[0].length, i - 6);
}

async function htmlFetch(url) {
  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'X-Requested-With': 'XMLHttpRequest'
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(6500)
      });
      if (res.status === 404) return '';
      if (res.ok) return await res.text();
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise(r => setTimeout(r, 300 * (attempt + 1)));
    }
  }
  throw new Error('Fetch failed after retries');
}

// LinkedIn Job Cards Parser
function parseJobCards(html, source = 'LinkedIn') {
  const results = [];
  const chunks = html.split(/data-entity-urn="urn:li:jobPosting:/).slice(1);

  for (const chunk of chunks) {
    const idMatch = chunk.match(/^(\d+)/);
    if (!idMatch) continue;
    const id = idMatch[1];

    const linkMatch = chunk.match(/class="base-card__full-link[^"]*"[^>]*href="([^"]+)"/i);
    const url = linkMatch ? decodeHtmlEntities(linkMatch[1]).split('?')[0] : `https://www.linkedin.com/jobs/view/${id}`;

    let title = null;
    const h3 = chunk.match(/class="base-search-card__title"[^>]*>([\s\S]*?)<\/h3>/i);
    if (h3) title = clean(h3[1]);
    if (!title) {
      const sr = chunk.match(/class="sr-only"[^>]*>([\s\S]*?)<\/span>/i);
      if (sr) title = clean(sr[1]);
    }
    if (!title) continue;

    let company = null;
    let companyUrl = null;
    const sub = chunk.match(/class="base-search-card__subtitle"[^>]*>([\s\S]*?)<\/h4>/i);
    if (sub) {
      const a = sub[1].match(/href="([^"]+)"/i);
      if (a) companyUrl = decodeHtmlEntities(a[1]).split('?')[0];
      company = clean(sub[1]) || null;
    }

    const loc = chunk.match(/class="job-search-card__location"[^>]*>([\s\S]*?)<\/span>/i);
    const location = loc ? clean(loc[1]) || null : null;
    const dt = chunk.match(/class="job-search-card__listdate[^"]*"[^>]*datetime="([^"]+)"/i);
    const date = dt ? dt[1] : null;

    results.push({
      id,
      title,
      company: company || 'Direct Employer',
      companyUrl,
      location: location || 'Remote / Hybrid',
      date: date || new Date().toISOString().split('T')[0],
      url,
      source,
      isActive: true
    });
  }
  return results;
}

function parseJobDetail(html, id) {
  const titleMatch = html.match(/class="(?:top-card-layout__title|topcard__title)[^"]*"[^>]*>([\s\S]*?)<\/h[12]>/i);
  const title = titleMatch ? clean(titleMatch[1]) : 'Job Posting';

  const orgMatch = html.match(/class="topcard__org-name-link[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
  const company = orgMatch ? clean(orgMatch[2]) : 'Direct Employer';
  const companyUrl = orgMatch ? decodeHtmlEntities(orgMatch[1]).split('?')[0] : null;

  const locMatch = html.match(/class="topcard__flavor topcard__flavor--bullet"[^>]*>([\s\S]*?)<\/span>/i);
  const location = locMatch ? clean(locMatch[1]) : 'Remote / Hybrid';

  let description = null;
  const descHtml = extractDivContent(html, 'show-more-less-html__markup') || extractDivContent(html, 'description__text');
  if (descHtml) {
    const withBreaks = descHtml
      .replace(/\s+/g, ' ')
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/(p|li|ul|ol|div|h\d)>/gi, '\n');
    description = withBreaks.split('\n').map(clean).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  const criteria = {};
  const itemRe = /class="description__job-criteria-subheader"[^>]*>([\s\S]*?)<\/h3>[\s\S]*?class="description__job-criteria-text[^"]*"[^>]*>([\s\S]*?)<\/span>/gi;
  let cm;
  while ((cm = itemRe.exec(html)) !== null) {
    criteria[clean(cm[1])] = clean(cm[2]);
  }

  return {
    id,
    title,
    company,
    companyUrl,
    location,
    description: description || 'Detailed requirements available on live job board posting.',
    seniority: criteria['Seniority level'] || 'Mid-Senior level',
    employmentType: criteria['Employment type'] || 'Full-time',
    jobFunction: criteria['Job function'] || null,
    industries: criteria['Industries'] || 'Technology, Software',
    isActive: !html.includes('closed-job-badge') && !html.includes('no-longer-accepting'),
    url: `https://www.linkedin.com/jobs/view/${id}`,
    source: 'LinkedIn'
  };
}

// Portal 1: LinkedIn Multi-Page Fetcher
async function fetchLinkedInJobs(query, loc, remote, limit) {
  const pagesNeeded = Math.min(5, Math.ceil(Math.max(10, limit) / 10));
  const pagePromises = [];

  for (let i = 0; i < pagesNeeded; i++) {
    const start = i * 10;
    const params = new URLSearchParams();
    if (query) params.set('keywords', query);
    if (loc) params.set('location', loc);
    if (remote === 'remote') params.set('f_WT', '2');
    if (remote === 'hybrid') params.set('f_WT', '3');
    if (remote === 'onsite') params.set('f_WT', '1');
    params.set('start', String(start));

    pagePromises.push(
      htmlFetch(`${SEARCH_URL}?${params.toString()}`)
        .then(html => parseJobCards(html, 'LinkedIn'))
        .catch(() => [])
    );
  }

  const settled = await Promise.allSettled(pagePromises);
  const combined = [];
  for (const s of settled) {
    if (s.status === 'fulfilled' && Array.isArray(s.value)) {
      combined.push(...s.value);
    }
  }

  const seen = new Set();
  const deduped = [];
  for (const c of combined) {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      deduped.push(c);
    }
  }
  return deduped;
}

// Portal 2: FreeHire.me Multi-ATS Aggregator
async function fetchFreehireJobs(query, loc, remote, limit) {
  try {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    params.set('limit', String(Math.min(50, Math.max(20, limit * 2))));
    if (remote === 'remote') params.set('work_mode', 'remote');
    if (remote === 'hybrid') params.set('work_mode', 'hybrid');
    if (remote === 'onsite') params.set('work_mode', 'onsite');

    const res = await fetch(`https://freehire.me/api/v1/agent/jobs/search?${params.toString()}`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5500)
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data.data || !Array.isArray(data.data)) return [];

    let items = data.data;
    const locClean = (loc || '').trim().toLowerCase();
    if (locClean && !['remote', 'global', 'worldwide', 'all', 'anywhere'].includes(locClean)) {
      const indiaCities = ['india', 'hyderabad', 'bengaluru', 'bangalore', 'pune', 'gurugram', 'gurgaon', 'noida', 'delhi', 'mumbai', 'chennai', 'telangana', 'karnataka', 'maharashtra', 'haryana'];
      const locFiltered = items.filter(j => {
        const jLoc = `${j.location || ''} ${j.locations?.[0]?.name || ''}`.toLowerCase();
        if (locClean === 'india') return indiaCities.some(c => jLoc.includes(c));
        return jLoc.includes(locClean) || (locClean === 'bengaluru' && jLoc.includes('bangalore')) || (locClean === 'gurugram' && jLoc.includes('gurgaon'));
      });
      if (locFiltered.length > 0) items = locFiltered;
    }

    return items.map(j => {
      const uid = j.public_slug || j.external_id || j.id || Math.random().toString(36).slice(2, 9);
      const rawDesc = j.description || j.snippet || '';
      return {
        id: `fh-${String(uid).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48)}`,
        title: j.title || 'Software / Engineering Role',
        company: j.company?.name || j.company || 'Tech Employer',
        companyUrl: j.company?.website || null,
        location: j.locations?.[0]?.name || j.location || (remote === 'remote' ? 'Remote' : 'Global'),
        date: j.created_at ? j.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
        url: j.apply_url || j.url || (j.public_slug ? `https://freehire.me/jobs/${j.public_slug}` : '#'),
        description: rawDesc ? htmlToReadableText(rawDesc) : 'Real-time aggregated role from ATS job boards.',
        source: 'FreeHire ATS',
        seniority: j.seniority || 'Mid-Senior level',
        employmentType: j.work_mode || j.employment_type || 'Full-time',
        isActive: true
      };
    });
  } catch {
    return [];
  }
}

// Portal 3: Remotive Live Remote Tech API
async function fetchRemotiveJobs(query, limit) {
  try {
    const params = new URLSearchParams();
    if (query) params.set('search', query);
    params.set('limit', String(Math.min(30, Math.max(10, limit))));
    const res = await fetch(`https://remotive.com/api/remote-jobs?${params.toString()}`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5500)
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data.jobs)) return [];

    return data.jobs.slice(0, limit).map(j => ({
      id: `rem-${j.id}`,
      title: j.title || 'Remote Tech Role',
      company: j.company_name || 'Remote Employer',
      companyUrl: j.url || null,
      location: j.candidate_required_location || 'Remote (Global)',
      date: j.publication_date ? j.publication_date.split('T')[0] : new Date().toISOString().split('T')[0],
      url: j.url || '#',
      description: htmlToReadableText(j.description || ''),
      source: 'Remotive',
      seniority: 'Mid-Senior level',
      employmentType: j.job_type || 'Full-time',
      isActive: true
    }));
  } catch {
    return [];
  }
}

// Portal 4: Arbeitnow Remote & EU/Global Tech Board
async function fetchArbeitnowJobs(query, limit) {
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5500)
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data.data || !Array.isArray(data.data)) return [];

    const qWords = (query || '').toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const filtered = data.data.filter(j => {
      const full = `${j.title} ${j.company_name} ${j.tags?.join(' ') || ''}`.toLowerCase();
      return qWords.length === 0 || qWords.some(w => full.includes(w));
    });

    return filtered.slice(0, limit).map(j => ({
      id: `ab-${j.slug || Math.random().toString(36).slice(2, 9)}`,
      title: j.title || 'Software Engineer',
      company: j.company_name || 'Tech Company',
      companyUrl: j.url || null,
      location: j.remote ? 'Remote' : (j.location || 'Europe / Global'),
      date: j.created_at ? new Date(j.created_at * 1000).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      url: j.url || '#',
      description: htmlToReadableText(j.description || ''),
      source: 'Arbeitnow',
      seniority: 'Mid-Senior level',
      employmentType: j.job_types?.[0] || 'Full-time',
      isActive: true
    }));
  } catch {
    return [];
  }
}

// Portal 5: Internshala Live Scraper (authentic scraped roles only)
async function fetchInternshalaJobs(query, limit) {
  try {
    const slug = (query || 'software').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    const url = `https://internshala.com/jobs/${slug}-jobs/`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return [];
    const html = await res.text();
    const cardRegex = /<div[^>]+class="[^"]*individual_internship[^"]*"[^>]*data-href="([^"]+)"[\s\S]*?<h3[^>]+class="job-internship-name"[^>]*>([\s\S]*?)<\/h3>[\s\S]*?<p[^>]+class="company-name"[^>]*>([\s\S]*?)<\/p>[\s\S]*?<span[^>]+class="stipend"[^>]*>([\s\S]*?)<\/span>/gi;
    const scraped = [];
    let m;
    while ((m = cardRegex.exec(html)) !== null) {
      scraped.push({
        id: `ish-${Math.random().toString(36).slice(2, 9)}`,
        title: clean(m[2]),
        company: clean(m[3]),
        location: 'India / Remote',
        date: new Date().toISOString().split('T')[0],
        url: `https://internshala.com${m[1]}`,
        source: 'Internshala',
        description: `Compensation: ${clean(m[4])}. Live role listed on Internshala.`,
        seniority: 'Entry / Associate',
        employmentType: 'Full-time',
        isActive: true
      });
      if (scraped.length >= limit) break;
    }
    return scraped;
  } catch {
    return [];
  }
}

// Anti-Spam & Scam Detection Guard
export function auditJobAuthenticity(job) {
  const fullText = `${job.title} ${job.description || ''} ${job.notes || ''}`.toLowerCase();

  const FRAUD_PATTERNS = [
    { re: /registration\s*(?:fee|charges?|amount)/i, reason: 'Demands upfront registration fee' },
    { re: /processing\s*(?:fee|charges?)/i, reason: 'Demands processing fee' },
    { re: /refundable\s*security\s*deposit/i, reason: 'Demands refundable security deposit' },
    { re: /pay\s*(?:rs\.?|inr|₹)\s*\d+/i, reason: 'Explicit payment request in job description' },
    { re: /whatsapp\s*(?:us|me|hr|message)\s*(?:at|on)?\s*[\+\d]/i, reason: 'Unverified WhatsApp recruitment redirect' },
    { re: /telegram\s*(?:group|link|channel|task|bot)/i, reason: 'Suspicious Telegram task channel redirection' },
    { re: /data\s*entry\s*(?:sms|captcha|typing)\s*job/i, reason: 'High-risk data entry / captcha scam pattern' },
    { re: /no\s*interview\s*direct\s*(?:joining|selection)/i, reason: 'Unrealistic "no interview direct selection" claim' },
    { re: /laptop\s*(?:courier|delivery|security)\s*charges?/i, reason: 'Laptop courier fee scam' }
  ];

  for (const fp of FRAUD_PATTERNS) {
    if (fp.re.test(fullText)) {
      return {
        isSpam: true,
        trustScore: 0,
        badgeText: '⚠️ SCAM DETECTED',
        badgeClass: 'badge-spam',
        reason: fp.reason
      };
    }
  }

  const isTopBrand = /google|microsoft|amazon|tcs|infosys|wipro|scale ai|meta|apple|netflix|databricks|razorpay|swiggy|zomato|siemens/i.test(job.company || '');
  const contactText = (job.companyUrl || '') + ' ' + fullText;
  if (isTopBrand) {
    const emailMatch = contactText.match(/[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    if (emailMatch) {
      const domain = emailMatch[1].toLowerCase();
      if (['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'rediffmail.com'].includes(domain)) {
        return {
          isSpam: true,
          trustScore: 15,
          badgeText: '⚠️ SUSPICIOUS HR EMAIL',
          badgeClass: 'badge-spam',
          reason: `Top brand (${job.company}) associated with free webmail @${domain}`
        };
      }
    }
  }

  return {
    isSpam: false,
    trustScore: 98,
    badgeText: '🛡️ VERIFIED',
    badgeClass: 'badge-verified',
    reason: 'Zero scam triggers detected'
  };
}

// Employer Ratings & Benchmarks
const EMPLOYER_DIRECTORY = {
  'razorpay': { rating: 4.2, reviews: '2.4k+', ctcRange: '₹18.5 LPA – ₹34 LPA', wlb: 4.0, recommend: '84%', verified: true },
  'swiggy': { rating: 4.1, reviews: '5.1k+', ctcRange: '₹16 LPA – ₹32 LPA', wlb: 3.9, recommend: '80%', verified: true },
  'zomato': { rating: 4.0, reviews: '4.8k+', ctcRange: '₹15 LPA – ₹30 LPA', wlb: 3.8, recommend: '79%', verified: true },
  'databricks': { rating: 4.5, reviews: '1.9k+', ctcRange: '$120k – $210k USD', wlb: 4.3, recommend: '92%', verified: true },
  'microsoft': { rating: 4.3, reviews: '28k+', ctcRange: '₹26 LPA – ₹55 LPA', wlb: 4.2, recommend: '89%', verified: true },
  'google': { rating: 4.5, reviews: '34k+', ctcRange: '₹32 LPA – ₹70 LPA', wlb: 4.4, recommend: '93%', verified: true },
  'siemens': { rating: 4.2, reviews: '12k+', ctcRange: '₹10 LPA – ₹26 LPA', wlb: 4.1, recommend: '84%', verified: true },
  'tcs': { rating: 3.8, reviews: '120k+', ctcRange: '₹4.5 LPA – ₹14 LPA', wlb: 3.7, recommend: '72%', verified: true },
  'infosys': { rating: 3.7, reviews: '98k+', ctcRange: '₹4.2 LPA – ₹13 LPA', wlb: 3.6, recommend: '70%', verified: true },
  'expleo': { rating: 3.9, reviews: '2.1k+', ctcRange: '₹8 LPA – ₹20 LPA', wlb: 3.9, recommend: '76%', verified: true }
};

function getEmployerInsights(companyName) {
  const norm = (companyName || '').toLowerCase().trim();
  for (const [k, v] of Object.entries(EMPLOYER_DIRECTORY)) {
    if (norm && (norm.includes(k) || k.includes(norm))) {
      return { name: companyName, ...v };
    }
  }
  return {
    name: companyName || 'Tech Employer',
    rating: 4.0,
    reviews: 'Benchmark',
    ctcRange: 'Market Standard Range',
    wlb: 3.9,
    recommend: '78%',
    verified: false
  };
}

function getSalaryBenchmark(companyName) {
  const salaryPath = path.join(ROOT_DIR, 'salary_data.json');
  try {
    if (fs.existsSync(salaryPath)) {
      const data = JSON.parse(fs.readFileSync(salaryPath, 'utf8'));
      const query = (companyName || '').toLowerCase().trim();
      for (const comp of data.companies || []) {
        if (query.includes(comp.company.toLowerCase()) || comp.company.toLowerCase().includes(query)) {
          const firstCat = Object.values(comp.categories || {})[0] || { index: 120 };
          const diff = Math.round(firstCat.index - 100);
          return {
            name: comp.company,
            baseline: diff >= 0 ? `Market +${diff}%` : `Market ${diff}%`,
            index: firstCat.index.toFixed(1),
            role: comp.company + ' Technical Staff'
          };
        }
      }
    }
  } catch {}
  return {
    name: companyName || 'Employer',
    baseline: 'Market Median',
    index: '100.0',
    role: 'Engineering / Software Role'
  };
}

// Schema.org JSON-LD Extractor
function extractJsonLdJobPosting(html) {
  if (!html) return null;
  const jsonLdRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = jsonLdRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      const list = Array.isArray(parsed) ? parsed : (parsed['@graph'] || [parsed]);
      for (const item of list) {
        if (item['@type'] === 'JobPosting' || (Array.isArray(item['@type']) && item['@type'].includes('JobPosting'))) {
          return {
            title: item.title,
            company: item.hiringOrganization?.name || 'Direct Employer',
            location: item.jobLocation?.address?.addressLocality || 'Remote',
            description: stripTags(item.description || ''),
            datePosted: item.datePosted || new Date().toISOString().split('T')[0],
            employmentType: item.employmentType || 'Full-time',
            directUrl: item.url || null
          };
        }
      }
    } catch {}
  }
  return null;
}

// Candidate Profile Loader
export function getCandidateProfile() {
  const profPath = path.join(ROOT_DIR, 'candidate_profile.json');
  const examplePath = path.join(ROOT_DIR, 'candidate_profile.example.json');
  for (const p of [profPath, examplePath]) {
    try {
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      }
    } catch {}
  }
  return {
    fullName: '',
    email: '',
    phone: '',
    location: '',
    headline: '',
    skills: '',
    achievements: ''
  };
}

// Word-Boundary Keyword Matcher
function hasTerm(text, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text);
}

const SKILL_CATALOG = [
  'siemens polarion', 'polarion', 'alm', 'plm', 'requirements', 'engineering workflows',
  'workflows', 'technical documentation', 'documentation', 'automotive', 'enterprise',
  'integration', 'web design', 'web designing', 'website layouts', 'user interface',
  'ui design', 'ux design', 'figma', 'agentic ai', 'ai-powered automation', 'automation',
  'local ai', 'automated workflows', 'workflow automation', 'java', 'velocity', 'jira',
  'confluence', 'gitlab', 'github', 'git', 'html', 'css', 'javascript', 'typescript',
  'react', 'next.js', 'node.js', 'python', 'pytorch', 'tensorflow', 'scikit-learn',
  'llm', 'llms', 'generative ai', 'rag', 'langchain', 'langgraph', 'llamaindex',
  'vector', 'fastapi', 'docker', 'kubernetes', 'postgresql', 'sql', 'rest api',
  'apis', 'ci/cd', 'machine learning', 'deep learning', 'prompt engineering', 'aws',
  'gcp', 'azure', 'redis', 'full stack', 'backend', 'frontend', 'nlp', 'data science',
  'cloud', 'aspice', 'iso 26262', 'v-model', 'qa', 'testing', 'agile', 'scrum'
];

// 4-Dimensional Fit Evaluation Engine
export function evaluateJob(job, profile) {
  const fullText = `${job.title || ''} ${job.description || ''}`.toLowerCase();
  const profileCorpus = `${profile.headline || ''} ${profile.skills || ''} ${profile.achievements || ''}`.toLowerCase();

  const jobTechKeywords = SKILL_CATALOG.filter(tech => hasTerm(fullText, tech));
  const titleLower = (job.title || '').toLowerCase();

  const isSalesOrNonTech = [
    'sales', 'business development', 'bdr', 'sdr', 'recruiter',
    'telecalling', 'telecaller', 'human resources', 'social media manager', 'staffing'
  ].some(t => titleLower.includes(t));

  const isTechTitle = [
    'developer', 'engineer', 'architect', 'polarion', 'alm', 'plm',
    'automation', 'designer', 'web', 'consultant', 'analyst', 'specialist',
    'software', 'ai', 'data', 'full stack', 'backend', 'frontend', 'devops', 'qa'
  ].some(t => titleLower.includes(t));

  if (isSalesOrNonTech || (jobTechKeywords.length === 0 && !isTechTitle)) {
    return {
      score: 0.5,
      badge: 'DOMAIN MISMATCH',
      badgeClass: 'disqualified',
      summary: `"${job.title}" appears non-technical with minimal alignment to your engineering/software profile.`,
      domainOverlap: 0,
      skillsOverlap: 0,
      matched: [],
      missing: ['Software / Engineering Domain'],
      dimensions: { technical: 5, experience: 10, behavioral: 15, career: 0 }
    };
  }

  const matched = [];
  const missing = [];
  jobTechKeywords.forEach(kw => {
    const stem = kw.replace(/ing$|s$/, '');
    const isMatch = hasTerm(profileCorpus, kw) || (stem.length >= 4 && hasTerm(profileCorpus, stem));
    if (isMatch) matched.push(kw.toUpperCase());
    else missing.push(kw.toUpperCase());
  });

  // Also check candidate's own comma-separated skills directly against job text
  const candidateTokens = (profile.skills || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(s => s.length >= 3);
  candidateTokens.forEach(token => {
    if (hasTerm(fullText, token) && !matched.includes(token.toUpperCase())) {
      matched.push(token.toUpperCase());
    }
  });

  const uniqueMatched = [...new Set(matched)];
  const uniqueMissing = [...new Set(missing)];

  const totalDiscovered = uniqueMatched.length + uniqueMissing.length;
  let matchRatio = totalDiscovered > 0 ? uniqueMatched.length / totalDiscovered : (isTechTitle ? 0.5 : 0.25);

  const skillsPercentage = Math.round(matchRatio * 100);
  const domainPercentage = isTechTitle ? 90 : 55;

  const technicalDim = Math.min(100, Math.max(25, Math.round(matchRatio * 85 + 15)));
  const isSeniorTitle = /senior|staff|lead|principal/i.test(titleLower);
  const experienceDim = isSeniorTitle ? 68 : 90;
  const behavioralDim = 88;
  const careerDim = uniqueMatched.length > 0 ? Math.min(98, 68 + uniqueMatched.length * 6) : (isTechTitle ? 75 : 45);

  let calculatedScore = 1.6 + (matchRatio * 3.3);
  if (isTechTitle && uniqueMatched.length >= 2) {
    calculatedScore = Math.max(calculatedScore, 4.1);
  } else if (isTechTitle && uniqueMatched.length === 1) {
    calculatedScore = Math.max(calculatedScore, 3.6);
  }
  calculatedScore = Math.min(5.0, Math.max(1.0, calculatedScore));
  const finalScore = Number(calculatedScore.toFixed(1));

  let badge = 'SOLID CORE FIT';
  let badgeClass = 'moderate';
  let summary = `Aligned with ${job.title} fundamentals; review skill gaps before tailoring.`;

  if (finalScore >= 4.0) {
    badge = '★ STRONG FIT MATCH';
    badgeClass = 'strong';
    summary = `High alignment! Profile matches ${uniqueMatched.slice(0, 3).join(', ') || job.title} requirements.`;
  } else if (finalScore < 2.5) {
    badge = 'STRETCH ROLE';
    badgeClass = 'disqualified';
    summary = 'Significant skill gaps detected; good target for upskilling.';
  }

  return {
    score: finalScore,
    badge,
    badgeClass,
    summary,
    domainOverlap: domainPercentage,
    skillsOverlap: skillsPercentage,
    matched: uniqueMatched,
    missing: uniqueMissing,
    dimensions: {
      technical: technicalDim,
      experience: experienceDim,
      behavioral: behavioralDim,
      career: careerDim
    }
  };
}

// Resume Plain-Text Parser (Deterministic fallback + optional LLM enhancement)
export function parseResumeTextDeterministic(rawText) {
  const text = String(rawText || '').trim();
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+?\d[\d\s\-()]{7,16}\d)/);

  let fullName = '';
  for (const line of lines.slice(0, 5)) {
    if (!line.includes('@') && !/\d{6,}/.test(line) && line.length >= 3 && line.length <= 50 && /^[a-zA-Z\s.'-]+$/.test(line)) {
      fullName = line;
      break;
    }
  }

  const locationLine = lines.slice(0, 8).find(l => /(india|usa|uk|remote|hybrid|tx|ca|ny|bengaluru|hyderabad|pune|delhi|gurugram|london|berlin)/i.test(l) && !l.includes('@'));
  const headlineLine = lines.slice(1, 6).find(l => l !== fullName && !l.includes('@') && l.length > 10 && l.length < 110) || '';

  const foundSkills = [];
  const lower = text.toLowerCase();
  SKILL_CATALOG.forEach(s => {
    if (hasTerm(lower, s)) {
      foundSkills.push(s.replace(/\b\w/g, c => c.toUpperCase()));
    }
  });

  const bullets = lines
    .filter(l => /^[•\-\*]\s+/.test(l) || (l.length > 35 && l.length < 220 && /^(built|developed|designed|worked|supported|led|implemented|created|managed|contributed|delivered)/i.test(l)))
    .slice(0, 6)
    .map(b => `• ${b.replace(/^[•\-\*]\s*/, '')}`);

  return {
    fullName,
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0].trim() : '',
    location: locationLine ? locationLine.split('·')[0].trim() : '',
    headline: headlineLine,
    skills: [...new Set(foundSkills)].join(', '),
    achievements: bullets.join('\n')
  };
}

// Multi-Provider Intelligence Engine (Gemini + Local Ollama + Built-in Fallback)
async function callIntelligenceEngine(promptText) {
  const settings = loadSettings();
  const provider = settings.aiProvider || 'auto';

  const tryGemini = async () => {
    if (!settings.geminiApiKey) return null;
    const model = settings.geminiModel || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { temperature: 0.6, maxOutputTokens: 2500 }
        }),
        signal: AbortSignal.timeout(12000)
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim().length > 40) return { text: text.trim(), used: `Gemini (${model})` };
      }
    } catch {}
    return null;
  };

  const tryOllama = async () => {
    if (!settings.ollamaUrl || !settings.ollamaModel) return null;
    try {
      const res = await fetch(`${settings.ollamaUrl.replace(/\/$/, '')}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.ollamaModel,
          prompt: promptText,
          stream: false
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.response && data.response.trim().length > 40) {
          return { text: data.response.trim(), used: `Ollama (${settings.ollamaModel})` };
        }
      }
    } catch {}
    return null;
  };

  if (provider === 'template') return null;
  if (provider === 'gemini') return await tryGemini();
  if (provider === 'ollama') return await tryOllama();

  // Auto mode: Gemini if configured, else local Ollama, else template fallback
  if (settings.geminiApiKey) {
    const g = await tryGemini();
    if (g) return g;
  }
  const o = await tryOllama();
  if (o) return o;
  return null;
}

// Dynamic Interview Prep Fallback
function getComprehensiveInterviewMaster(job, profile) {
  const skillsList = (profile?.skills || 'Software Engineering, APIs, Automation').split(',').slice(0, 4).map(s => s.trim()).filter(Boolean).join(', ');
  const headline = profile?.headline || 'Software & Technology Professional';
  const name = profile?.fullName || 'Candidate';
  return `### Comprehensive Interview Guide: ${job.title} at ${job.company}

---

### Technical Deep-Dive & Workflow Questions

#### 1. Core Role Alignment & Architecture
* **Target Question:** "Walk us through how you have applied ${skillsList} in real projects relevant to ${job.title}."
* **Technical Answer Strategy:**
  • **Context:** Connect your background (${headline}) directly to ${job.company}'s workflow and system requirements.
  • **Execution:** Detail how you gather requirements, design clean maintainable workflows/interfaces, and document technical decisions.
* **Key Proof Points:** Cite concrete deliverables and reliability outcomes from your experience bullets.

#### 2. Debugging, Trade-offs & Integration
* **Target Question:** "Describe a challenging technical or integration problem you solved independently and how you validated the fix."
* **Technical Answer Strategy:**
  • **Methodical Isolation:** Walk through reproducing the issue, checking logs/boundaries, testing edge cases, and preventing regressions.
  • **Cross-Team Clarity:** Explain how you communicated status and documented the resolution for stakeholders.

#### 3. Emerging Tooling & Automation Mindset
* **Target Question:** "Where do you see workflow automation or AI-assisted tooling delivering practical value in this role?"
* **Technical Answer Strategy:**
  • **Pragmatic Impact:** Highlight automating repetitive checks, templates, or data handoffs while maintaining human verification and accuracy.

---

### Behavioral & Collaboration Scenarios (STAR Method)

#### 4. Delivering Under Changing Requirements
* **Target Question:** "Tell me about a time project requirements shifted or you had to adapt quickly to a new team environment."
* **STAR Breakdown:**
  • **Situation:** Mid-project shift in technical priorities or stakeholder expectations.
  • **Task:** Keep deliverables on track without sacrificing quality or documentation.
  • **Action:** Broke down the updated requirements, aligned early with engineering stakeholders, and shipped incrementally.
  • **Result:** Maintained delivery trust and clear project continuity for ${name}.

---

### Strategic Reverse Questions (To Ask the Hiring Team)

1. **First 90 Days:** "What are the top workflow, product, or engineering bottlenecks the ${job.title} role will tackle in the first 90 days?"
2. **Collaboration:** "How do engineering, design, and stakeholder teams collaborate on requirements and releases?"
3. **Growth Path:** "What distinguishes someone who excels in this role after 6–12 months?"`;
}

// CV Multi-Format Exporters (LaTeX & Markdown)
function escapeLatex(str) {
  return String(str || '')
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

function buildExportedCv(profile, job, summaryOverride, format) {
  const name = profile.fullName || 'Candidate Name';
  const email = profile.email || 'candidate@example.com';
  const phone = profile.phone || '';
  const loc = profile.location || 'Remote';
  const headline = profile.headline || 'Software & Technology Professional';
  const skills = profile.skills || '';
  const summary = summaryOverride || headline;
  const bullets = (profile.achievements || '')
    .split(/\r?\n/)
    .map(b => b.replace(/^[•\-\*]\s*/, '').trim())
    .filter(Boolean);

  if (format === 'tex') {
    const parts = name.trim().split(/\s+/);
    const first = escapeLatex(parts[0] || 'Candidate');
    const last = escapeLatex(parts.slice(1).join(' ') || '');
    const bulletTex = bullets.length > 0
      ? bullets.map(b => `    \\item ${escapeLatex(b)}`).join('\n')
      : '    \\item Add achievements in Profile Vault.';
    return `%% Generated by NexHire ATS Resume Studio
\\documentclass[11pt,a4paper,sans]{moderncv}
\\moderncvstyle{banking}
\\moderncvcolor{blue}
\\usepackage[scale=0.82]{geometry}

\\name{${first}}{${last}}
\\address{${escapeLatex(loc)}}{}{}
${phone ? `\\phone[mobile]{${escapeLatex(phone)}}` : ''}
\\email{${escapeLatex(email)}}

\\begin{document}
\\makecvtitle

\\section{Profile Summary}
${escapeLatex(summary)}

\\section{Technical Competencies}
${escapeLatex(skills)}

\\section{Experience \\& Key Highlights}
\\begin{itemize}
${bulletTex}
\\end{itemize}

\\end{document}
`;
  }

  // Markdown format
  return `# ${name}
**${headline}**  
${loc}${email ? ` · ${email}` : ''}${phone ? ` · ${phone}` : ''}

${job ? `> Tailored for **${job.title}** at **${job.company}**\n` : ''}
## Professional Summary
${summary}

## Technical Competencies
${skills}

## Experience & Key Highlights
${bullets.map(b => `- ${b}`).join('\n')}
`;
}

// CSV Tracker Helpers (Read, Append, Update, Delete)
function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function csvCell(val) {
  const s = String(val ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${s}"`;
}

const CSV_HEADER = '"date","company","sector","role","employment_type","source","status","contact","match_score","notes","next_action","follow_up_date","posting_url","outcome_notes"';

function getTrackerData() {
  const csvPath = path.join(ROOT_DIR, 'job_search_tracker.csv');
  try {
    if (!fs.existsSync(csvPath)) return [];
    const raw = fs.readFileSync(csvPath, 'utf8');
    const lines = raw.split(/\r?\n/).filter(Boolean);
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const fields = parseCsvLine(lines[i]);
      if (fields.length >= 4) {
        rows.push({
          rowIndex: i - 1,
          date: fields[0] || '',
          company: fields[1] || '',
          sector: fields[2] || 'Technology',
          role: fields[3] || '',
          employment_type: fields[4] || 'Full-time',
          source: fields[5] || 'Job Board',
          status: fields[6] || 'applied',
          contact: fields[7] || 'Hiring Team',
          score: fields[8] || '4.0',
          notes: fields[9] || '',
          next_action: fields[10] || '',
          follow_up_date: fields[11] || '',
          url: fields[12] || '#',
          outcome_notes: fields[13] || ''
        });
      }
    }
    return rows;
  } catch {
    return [];
  }
}

function writeTrackerData(rows) {
  const csvPath = path.join(ROOT_DIR, 'job_search_tracker.csv');
  const lines = [CSV_HEADER];
  for (const r of rows) {
    lines.push([
      csvCell(r.date),
      csvCell(r.company),
      csvCell(r.sector || 'Technology'),
      csvCell(r.role),
      csvCell(r.employment_type || 'Full-time'),
      csvCell(r.source || 'NexHire Studio'),
      csvCell(r.status || 'applied'),
      csvCell(r.contact || 'Hiring Team'),
      csvCell(r.score || '4.0'),
      csvCell(r.notes || ''),
      csvCell(r.next_action || ''),
      csvCell(r.follow_up_date || ''),
      csvCell(r.url || '#'),
      csvCell(r.outcome_notes || '')
    ].join(','));
  }
  fs.writeFileSync(csvPath, lines.join('\n') + '\n', 'utf8');
}

function appendTrackerRow(row) {
  const rows = getTrackerData();
  rows.push({
    date: row.date || new Date().toISOString().split('T')[0],
    company: row.company || 'Employer',
    sector: row.sector || 'Technology',
    role: row.role || 'Role',
    employment_type: row.employment_type || 'Full-time',
    source: row.source || 'NexHire Studio',
    status: row.status || 'applied',
    contact: row.contact || 'Hiring Team',
    score: row.score || '4.0',
    notes: row.notes || 'Tracked via NexHire',
    next_action: row.next_action || '',
    follow_up_date: row.follow_up_date || '',
    url: row.url || '#',
    outcome_notes: row.outcome_notes || ''
  });
  writeTrackerData(rows);
  return getTrackerData();
}

// Helper to parse JSON request body safely
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 2 * 1024 * 1024) {
        reject(new Error('Request payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

// Multi-Portal Aggregated Search Helper
async function runPortalSearch({ query, loc, remote, portal, limit }) {
  let collectedCards = [];

  if (portal === 'all') {
    const [liRes, fhRes, remRes, abRes] = await Promise.allSettled([
      fetchLinkedInJobs(query, loc, remote, Math.max(limit, 15)),
      fetchFreehireJobs(query, loc, remote, Math.max(limit, 15)),
      fetchRemotiveJobs(query, Math.min(15, limit)),
      fetchArbeitnowJobs(query, Math.min(15, limit))
    ]);
    if (fhRes.status === 'fulfilled') collectedCards.push(...fhRes.value);
    if (liRes.status === 'fulfilled') collectedCards.push(...liRes.value);
    if (remRes.status === 'fulfilled') collectedCards.push(...remRes.value);
    if (abRes.status === 'fulfilled') collectedCards.push(...abRes.value);
  } else if (portal === 'linkedin') {
    collectedCards.push(...(await fetchLinkedInJobs(query, loc, remote, limit)));
  } else if (portal === 'freehire') {
    collectedCards.push(...(await fetchFreehireJobs(query, loc, remote, limit)));
  } else if (portal === 'remotive') {
    collectedCards.push(...(await fetchRemotiveJobs(query, limit)));
  } else if (portal === 'arbeitnow') {
    collectedCards.push(...(await fetchArbeitnowJobs(query, limit)));
  } else if (portal === 'internshala') {
    collectedCards.push(...(await fetchInternshalaJobs(query, limit)));
  }

  // Deduplicate by ID or normalized Title+Company
  const seen = new Set();
  const uniqueCards = [];
  for (const c of collectedCards) {
    const key = `${(c.title || '').toLowerCase()}|${(c.company || '').toLowerCase()}`;
    if (!seen.has(c.id) && !seen.has(key)) {
      seen.add(c.id);
      seen.add(key);
      uniqueCards.push(c);
    }
  }

  const profile = getCandidateProfile();
  const evaluated = uniqueCards.map(c => {
    if (!customJobsStore.has(c.id)) customJobsStore.set(c.id, c);
    return {
      ...c,
      eval: evaluateJob(c, profile),
      salary: getSalaryBenchmark(c.company),
      ambitionbox: getEmployerInsights(c.company),
      audit: auditJobAuthenticity(c)
    };
  });

  const verified = evaluated.filter(j => !j.audit?.isSpam);
  verified.sort((a, b) => b.eval.score - a.eval.score);
  return limit > 0 ? verified.slice(0, limit) : verified;
}

// Build Dynamic Upskill Analysis from Real Scanned Jobs + Profile
function buildDynamicUpskill(profile) {
  const profileCorpus = `${profile.headline || ''} ${profile.skills || ''}`.toLowerCase();
  const freq = new Map();

  for (const job of customJobsStore.values()) {
    const ev = evaluateJob(job, profile);
    for (const gap of ev.missing || []) {
      freq.set(gap, (freq.get(gap) || 0) + 1);
    }
  }

  const DOC_LINKS = {
    'TYPESCRIPT': { category: 'Language', hours: '10 hrs', link: 'https://www.typescriptlang.org/docs/' },
    'PYTHON': { category: 'Language', hours: '12 hrs', link: 'https://docs.python.org/3/' },
    'JAVA': { category: 'Language / SDK', hours: '16 hrs', link: 'https://dev.java/learn/' },
    'JAVASCRIPT': { category: 'Web Frontend', hours: '10 hrs', link: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript' },
    'REACT': { category: 'Frontend UI', hours: '12 hrs', link: 'https://react.dev/learn' },
    'DOCKER': { category: 'Containers', hours: '8 hrs', link: 'https://docs.docker.com/get-started/' },
    'KUBERNETES': { category: 'Orchestration', hours: '15 hrs', link: 'https://kubernetes.io/docs/tutorials/' },
    'FASTAPI': { category: 'Backend APIs', hours: '6 hrs', link: 'https://fastapi.tiangolo.com/' },
    'POSTGRESQL': { category: 'Database', hours: '8 hrs', link: 'https://www.postgresql.org/docs/' },
    'SQL': { category: 'Data Querying', hours: '6 hrs', link: 'https://www.postgresql.org/docs/current/tutorial-sql.html' },
    'VELOCITY': { category: 'Templating / ALM', hours: '6 hrs', link: 'https://velocity.apache.org/engine/' },
    'REST API': { category: 'Integrations', hours: '6 hrs', link: 'https://restfulapi.net/' },
    'CI/CD': { category: 'DevOps', hours: '8 hrs', link: 'https://docs.github.com/actions' },
    'FIGMA': { category: 'UI/UX Design', hours: '8 hrs', link: 'https://help.figma.com/' },
    'LANGGRAPH': { category: 'Agentic AI', hours: '10 hrs', link: 'https://langchain-ai.github.io/langgraph/' }
  };

  let gaps = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count], idx) => {
      const meta = DOC_LINKS[name] || {
        category: 'Market Skill',
        hours: '8 hrs',
        link: `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(name)}`
      };
      return {
        name,
        category: meta.category,
        priority: idx < 2 ? 'High' : (idx < 4 ? 'Medium' : 'Low'),
        hours: meta.hours,
        reason: `Appeared as a gap in ${count} scanned role${count > 1 ? 's' : ''} compared to your current Profile Vault.`,
        link: meta.link,
        status: hasTerm(profileCorpus, name.toLowerCase()) ? 'Reinforce' : 'Priority Gap'
      };
    });

  if (gaps.length === 0) {
    gaps = [
      { name: 'REST & GraphQL Integrations', category: 'API Engineering', priority: 'High', hours: '8 hrs', reason: 'Core bridge between enterprise engineering tools, backends, and modern web UIs.', link: 'https://restfulapi.net/', status: 'Recommended' },
      { name: 'Automated Testing & CI/CD', category: 'Quality & Delivery', priority: 'Medium', hours: '10 hrs', reason: 'Requested across software, automation, and ALM roles.', link: 'https://docs.github.com/actions', status: 'Recommended' },
      { name: 'Docker & Containerization', category: 'Deployment', priority: 'Medium', hours: '8 hrs', reason: 'Standard packaging skill for local & cloud services.', link: 'https://docs.docker.com/get-started/', status: 'Recommended' }
    ];
  }

  const roadmap = gaps.slice(0, 4).map((g, idx) => ({
    week: `Week ${idx + 1}`,
    focus: g.name,
    objective: `Complete practical mini-project using ${g.name} (${g.hours}) and add verified proof bullets to your Profile Vault.`
  }));

  return { gaps, roadmap };
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    // Health Check
    if (pathname === '/api/health') {
      const settings = loadSettings();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        status: 'ok',
        service: 'NexHire Career Studio',
        version: '1.0.0',
        unlocked: true,
        aiProvider: settings.aiProvider,
        hasGeminiKey: Boolean(settings.geminiApiKey),
        ollamaModel: settings.ollamaModel,
        uptimeSec: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
      }));
    }

    // Static Assets
    const staticMap = {
      '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
      '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
      '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
      '/app.js': { file: 'app.js', type: 'application/javascript; charset=utf-8' },
      '/logo.svg': { file: 'logo.svg', type: 'image/svg+xml' },
      '/robots.txt': { file: 'robots.txt', type: 'text/plain; charset=utf-8' }
    };

    if (staticMap[pathname]) {
      const target = path.join(__dirname, 'public', staticMap[pathname].file);
      if (fs.existsSync(target)) {
        res.writeHead(200, { 'Content-Type': staticMap[pathname].type });
        return res.end(fs.readFileSync(target, 'utf8'));
      }
    }

    // Chrome Extension ZIP Download
    if (pathname === '/nexhire-extension.zip' || pathname === '/download/extension') {
      const zipPath = path.join(__dirname, 'public', 'nexhire-extension.zip');
      if (!fs.existsSync(zipPath)) {
        try { buildExtensionZip(); } catch {}
      }
      if (fs.existsSync(zipPath)) {
        const stat = fs.statSync(zipPath);
        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Length': stat.size,
          'Content-Disposition': 'attachment; filename="nexhire-extension.zip"'
        });
        return fs.createReadStream(zipPath).pipe(res);
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Extension package not found.');
    }

    // API: Live Multi-Portal Job Search (100% Unlocked)
    if (pathname === '/api/search') {
      const query = reqUrl.searchParams.get('q') || 'Software Engineer';
      const loc = reqUrl.searchParams.get('location') || 'Remote';
      const remote = reqUrl.searchParams.get('remote') || 'all';
      const portal = reqUrl.searchParams.get('portal') || 'all';
      const limit = Math.min(100, Math.max(1, parseInt(reqUrl.searchParams.get('limit') || '25', 10) || 25));

      const jobs = await runPortalSearch({ query, loc, remote, portal, limit });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        query,
        location: loc,
        portal,
        limit,
        count: jobs.length,
        jobs
      }));
    }

    // API: Smart Auto-Hunt derived from Candidate Profile
    if (pathname === '/api/auto-hunt') {
      const profile = getCandidateProfile();
      const loc = reqUrl.searchParams.get('location') || (profile.location || 'Remote').split(',')[0].trim() || 'Remote';
      const limit = Math.min(50, Math.max(5, parseInt(reqUrl.searchParams.get('limit') || '25', 10) || 25));

      const headlineRole = (profile.headline || '').split('|')[0].trim() || 'Software Engineer';
      const topSkills = (profile.skills || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 2);
      const queries = [...new Set([headlineRole, ...topSkills].filter(Boolean))].slice(0, 3);

      const batches = await Promise.allSettled(
        queries.map(q => runPortalSearch({ query: q, loc, remote: 'all', portal: 'all', limit: 15 }))
      );

      const seen = new Set();
      const merged = [];
      for (const b of batches) {
        if (b.status === 'fulfilled') {
          for (const j of b.value) {
            const key = `${(j.title || '').toLowerCase()}|${(j.company || '').toLowerCase()}`;
            if (!seen.has(j.id) && !seen.has(key)) {
              seen.add(j.id);
              seen.add(key);
              merged.push(j);
            }
          }
        }
      }
      merged.sort((a, b) => b.eval.score - a.eval.score);
      const jobs = merged.slice(0, limit);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        queries,
        location: loc,
        count: jobs.length,
        jobs
      }));
    }

    // API: Single Job Detail & Live Enrichment
    if (pathname.startsWith('/api/job/')) {
      const jobId = decodeURIComponent(pathname.replace('/api/job/', '').trim());
      const profile = getCandidateProfile();

      if (customJobsStore.has(jobId) && customJobsStore.get(jobId).description) {
        const cached = customJobsStore.get(jobId);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          job: cached,
          eval: evaluateJob(cached, profile),
          salary: getSalaryBenchmark(cached.company),
          ambitionbox: getEmployerInsights(cached.company),
          audit: auditJobAuthenticity(cached)
        }));
      }

      if (/^\d+$/.test(jobId)) {
        try {
          const html = await htmlFetch(`${DETAIL_URL}/${jobId}`);
          if (html) {
            const job = parseJobDetail(html, jobId);
            customJobsStore.set(jobId, job);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({
              job,
              eval: evaluateJob(job, profile),
              salary: getSalaryBenchmark(job.company),
              ambitionbox: getEmployerInsights(job.company),
              audit: auditJobAuthenticity(job)
            }));
          }
        } catch {}
      }

      if (customJobsStore.has(jobId)) {
        const cached = customJobsStore.get(jobId);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          job: cached,
          eval: evaluateJob(cached, profile),
          salary: getSalaryBenchmark(cached.company),
          ambitionbox: getEmployerInsights(cached.company),
          audit: auditJobAuthenticity(cached)
        }));
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: `Job #${jobId} could not be loaded.` }));
    }

    // API: Evaluate Custom / Pasted Job
    if (pathname === '/api/evaluate-custom' && req.method === 'POST') {
      try {
        const payload = await readJsonBody(req);
        const customId = 'custom-' + Date.now().toString(36);
        let extractedTitle = payload.title || 'Custom Role';
        let extractedComp = payload.company || 'Direct Employer';
        let extractedLoc = payload.location || 'Remote';
        let extractedDesc = payload.description || '';

        if (payload.url && payload.url.startsWith('http') && extractedDesc.length < 50) {
          try {
            const rawHtml = await htmlFetch(payload.url);
            const jsonLd = extractJsonLdJobPosting(rawHtml);
            if (jsonLd) {
              extractedTitle = jsonLd.title || extractedTitle;
              extractedComp = jsonLd.company || extractedComp;
              extractedLoc = jsonLd.location || extractedLoc;
              extractedDesc = jsonLd.description || extractedDesc;
            }
          } catch {}
        }

        const job = {
          id: customId,
          title: extractedTitle,
          company: extractedComp,
          location: extractedLoc,
          description: extractedDesc || 'Custom pasted job posting.',
          seniority: payload.seniority || 'Mid level',
          employmentType: payload.employmentType || 'Full-time',
          industries: 'Technology',
          isActive: true,
          url: payload.url || '#',
          source: 'Custom / Verified'
        };

        customJobsStore.set(customId, job);
        const profile = getCandidateProfile();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          job,
          eval: evaluateJob(job, profile),
          salary: getSalaryBenchmark(job.company),
          ambitionbox: getEmployerInsights(job.company),
          audit: auditJobAuthenticity(job)
        }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: e.message }));
      }
    }

    // API: Tailor Resume & Cover Letter (Unlimited)
    if (pathname === '/api/tailor' && req.method === 'POST') {
      try {
        const { job, profile, tone } = await readJsonBody(req);
        const activeProfile = profile?.fullName ? profile : getCandidateProfile();
        const toneDesc = tone === 'technical'
          ? 'Deeply technical, emphasizing architecture, workflows, and practical engineering details.'
          : (tone === 'founder' ? 'Direct, energetic, ownership-focused, and concise.' : 'Executive, structured, and focused on measurable impact.');

        const prompt = `You are a career strategist. Write a tailored, professional 3-paragraph cover letter without clichés (never use 'passionate about', 'hit the ground running', or 'spearheaded'). Only cite facts from the candidate profile below.
Tone: ${toneDesc}
Candidate: ${activeProfile.fullName}
Headline: ${activeProfile.headline}
Target Role: ${job?.title || 'Target Role'} at ${job?.company || 'Employer'}
Job Description: ${(job?.description || '').slice(0, 1200)}
Candidate Skills: ${activeProfile.skills}
Candidate Achievements: ${activeProfile.achievements}
Address to the Hiring Team.`;

        const aiOut = await callIntelligenceEngine(prompt);
        const topSkills = (activeProfile.skills || '').split(',').slice(0, 6).map(s => s.trim()).filter(Boolean).join(', ');
        const firstBullet = (activeProfile.achievements || '').split(/\r?\n/)[0]?.replace(/^[•\-\*]\s*/, '') || '';
        const summary = `${activeProfile.headline || 'Technology Professional'} targeting the ${job?.title || 'role'} at ${job?.company || 'your team'}. Experienced with ${topSkills || 'software development and engineering workflows'}.`;

        const fallbackLetter = `Dear Hiring Team,\n\nI am writing to express my interest in the ${job?.title || 'position'} at ${job?.company || 'your company'}. With my background as ${activeProfile.headline || 'a technology professional'}, my skills align closely with your team's needs.\n\nMy core competencies include ${topSkills || 'software development and workflow automation'}. ${firstBullet}\n\nI look forward to discussing how I can contribute to ${job?.company || 'your team'}.\n\nSincerely,\n${activeProfile.fullName || 'Candidate Name'}`;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          letter: aiOut?.text || fallbackLetter,
          summary,
          provider: aiOut?.used || 'Built-in Template Engine'
        }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: e.message }));
      }
    }

    // API: Export CV as LaTeX (.tex) or Markdown (.md)
    if (pathname === '/api/export-cv' && req.method === 'POST') {
      try {
        const { profile, job, summary, format } = await readJsonBody(req);
        const activeProfile = profile?.fullName ? profile : getCandidateProfile();
        const fmt = format === 'tex' ? 'tex' : 'md';
        const content = buildExportedCv(activeProfile, job, summary, fmt);
        const slug = (activeProfile.fullName || 'resume').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          format: fmt,
          filename: `${slug}_cv.${fmt}`,
          content
        }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: e.message }));
      }
    }

    // API: Interview Prep Studio (Unlimited)
    if (pathname === '/api/interview-prep' && req.method === 'POST') {
      try {
        const { job, profile } = await readJsonBody(req);
        const activeProfile = profile?.fullName ? profile : getCandidateProfile();
        const prompt = `You are a Principal Technical Hiring Manager preparing a candidate for an interview. Never fabricate claims not in their profile.
Target Role: ${job?.title || 'Software Engineer'} at ${job?.company || 'Employer'}
Job Description: ${(job?.description || '').slice(0, 1200)}
Candidate: ${activeProfile.fullName}
Headline: ${activeProfile.headline}
Skills: ${activeProfile.skills}
Achievements: ${activeProfile.achievements}

Generate a complete 4-part interview preparation guide using markdown headings (### / ####):
1. Technical Deep-Dives (3 role-specific questions with technical strategy and proof points)
2. System & Workflow Scenario (1 practical design/troubleshooting question)
3. Behavioral & Collaboration Scenarios (2 STAR Method breakdowns: Situation, Task, Action, Result)
4. Strategic Reverse Questions (3 smart questions to ask the interviewer).`;

        const aiOut = await callIntelligenceEngine(prompt);
        const prep = aiOut?.text || getComprehensiveInterviewMaster(job || { title: 'Software Role', company: 'Target Employer' }, activeProfile);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ prep, provider: aiOut?.used || 'Built-in Dossier Engine' }));
      } catch (e) {
        const fallback = getComprehensiveInterviewMaster({ title: 'Software Role', company: 'Target Employer' }, getCandidateProfile());
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ prep: fallback, provider: 'Built-in Dossier Engine' }));
      }
    }

    // API: Candidate Profile CRUD
    if (pathname === '/api/profile') {
      if (req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(getCandidateProfile()));
      }
      if (req.method === 'POST') {
        try {
          const parsed = await readJsonBody(req);
          fs.writeFileSync(path.join(ROOT_DIR, 'candidate_profile.json'), JSON.stringify(parsed, null, 2), 'utf8');
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ success: true, profile: parsed }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: e.message }));
        }
      }
    }

    // API: Parse Pasted Resume Text into Profile Fields
    if (pathname === '/api/parse-resume' && req.method === 'POST') {
      try {
        const { resumeText } = await readJsonBody(req);
        if (!resumeText || String(resumeText).trim().length < 20) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'Please paste at least 20 characters of resume text.' }));
        }
        const extracted = parseResumeTextDeterministic(resumeText);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: true, profile: extracted }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: e.message }));
      }
    }

    // API: AI Settings (Gemini + Local Ollama)
    if (pathname === '/api/settings') {
      if (req.method === 'GET') {
        const s = loadSettings();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          aiProvider: s.aiProvider,
          hasGeminiKey: Boolean(s.geminiApiKey),
          geminiKeyPreview: s.geminiApiKey ? `${s.geminiApiKey.slice(0, 6)}...${s.geminiApiKey.slice(-4)}` : '',
          geminiModel: s.geminiModel,
          ollamaUrl: s.ollamaUrl,
          ollamaModel: s.ollamaModel
        }));
      }
      if (req.method === 'POST') {
        try {
          const payload = await readJsonBody(req);
          const saved = saveSettings(payload);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({
            success: true,
            aiProvider: saved.aiProvider,
            hasGeminiKey: Boolean(saved.geminiApiKey),
            geminiModel: saved.geminiModel,
            ollamaUrl: saved.ollamaUrl,
            ollamaModel: saved.ollamaModel
          }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: e.message }));
        }
      }
    }

    // API: Tracker Full CRUD
    if (pathname === '/api/tracker') {
      if (req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ applications: getTrackerData() }));
      }
      if (req.method === 'POST') {
        try {
          const parsed = await readJsonBody(req);
          const applications = appendTrackerRow(parsed);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ success: true, applications }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: e.message }));
        }
      }
      if (req.method === 'PATCH') {
        try {
          const { rowIndex, status, notes, next_action } = await readJsonBody(req);
          const rows = getTrackerData();
          const idx = Number(rowIndex);
          if (Number.isInteger(idx) && rows[idx]) {
            if (status !== undefined) rows[idx].status = status;
            if (notes !== undefined) rows[idx].notes = notes;
            if (next_action !== undefined) rows[idx].next_action = next_action;
            writeTrackerData(rows);
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ success: true, applications: getTrackerData() }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: e.message }));
        }
      }
      if (req.method === 'DELETE') {
        try {
          const idx = Number(reqUrl.searchParams.get('index'));
          const rows = getTrackerData();
          if (Number.isInteger(idx) && rows[idx]) {
            rows.splice(idx, 1);
            writeTrackerData(rows);
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ success: true, applications: getTrackerData() }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: e.message }));
        }
      }
    }

    if (pathname === '/api/update-tracker-status' && req.method === 'POST') {
      try {
        const { company, role, newStatus, rowIndex } = await readJsonBody(req);
        const rows = getTrackerData();
        if (Number.isInteger(rowIndex) && rows[rowIndex]) {
          rows[rowIndex].status = newStatus;
        } else {
          rows.forEach(r => {
            if (r.company.toLowerCase() === (company || '').toLowerCase() && (!role || r.role.toLowerCase() === role.toLowerCase())) {
              r.status = newStatus;
            }
          });
        }
        writeTrackerData(rows);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: true, applications: getTrackerData() }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: e.message }));
      }
    }

    // API: Pipeline Analytics
    if (pathname === '/api/pipeline-analytics') {
      const rows = getTrackerData();
      const total = rows.length;
      const interviews = rows.filter(r => r.status === 'interview').length;
      const offers = rows.filter(r => r.status === 'offer' || r.status === 'hired').length;
      const active = rows.filter(r => r.status !== 'rejected' && r.status !== 'no_response').length;
      const rate = total > 0 ? Math.round((interviews / total) * 100) : 0;

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ total, interviews, offers, active, interviewRate: rate }));
    }

    // API: Dynamic Upskill Analysis
    if (pathname === '/api/upskill-analysis') {
      const profile = getCandidateProfile();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(buildDynamicUpskill(profile)));
    }

    // API: Follow-up & Thank-You Drafter
    if (pathname === '/api/draft-followup' && req.method === 'POST') {
      try {
        const { company, role, type } = await readJsonBody(req);
        const profile = getCandidateProfile();
        const topSkills = (profile.skills || '').split(',').slice(0, 5).map(s => s.trim()).filter(Boolean).join(', ');
        if (type === 'thank_you') {
          const draft = `Subject: Thank You – ${role} Interview Discussion\n\nDear Hiring Team,\n\nThank you for the conversation regarding the ${role} opportunity at ${company}. I appreciated learning more about your team's workflows and technical priorities.\n\nOur discussion reinforced my interest in bringing my background in ${topSkills || 'software development and engineering workflows'} to ${company}.\n\nPlease let me know if any additional details from my end would be helpful.\n\nBest regards,\n${profile.fullName || 'Candidate'}\n${[profile.phone, profile.email].filter(Boolean).join(' • ')}`;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ draft, subject: `Thank You – ${role} Interview Discussion` }));
        }
        const draft = `Subject: Following Up: ${role} Application – ${profile.fullName || 'Candidate'}\n\nDear Hiring Team at ${company},\n\nI hope you are having a productive week.\n\nI am writing to follow up on my application for the ${role} position. I remain enthusiastic about contributing my experience in ${topSkills || 'software engineering and technical workflows'} to your team.\n\nThank you for your time and consideration.\n\nSincerely,\n${profile.fullName || 'Candidate'}\n${[profile.phone, profile.email].filter(Boolean).join(' • ')}`;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ draft, subject: `Following Up: ${role} Application – ${profile.fullName || 'Candidate'}` }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: e.message }));
      }
    }

    // API: Salary & Employer Lookup
    if (pathname === '/api/salary-benchmark') {
      const q = reqUrl.searchParams.get('q') || '';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(getSalaryBenchmark(q)));
    }

    if (pathname === '/api/ambitionbox') {
      const comp = reqUrl.searchParams.get('company') || '';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(getEmployerInsights(comp)));
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  bootstrapWorkspaceFiles();
  try {
    buildExtensionZip();
  } catch (e) {
    console.warn('[ZIP PACKAGER] Warning:', e.message);
  }

  const server = createServer();
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      const nextPort = Number(PORT) + 1;
      console.warn(`[SERVER WARNING] Port ${PORT} is busy. Starting on http://localhost:${nextPort}...`);
      server.listen(nextPort, () => {
        console.log(`\n======================================================`);
        console.log(`🚀 NexHire Studio is LIVE at http://localhost:${nextPort}`);
        console.log(`======================================================\n`);
      });
    } else {
      console.error('Server error:', err);
    }
  });

  server.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 NexHire Studio is LIVE at http://localhost:${PORT}`);
    console.log(`======================================================\n`);
  });
}
