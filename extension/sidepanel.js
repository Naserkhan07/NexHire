// NexHire Copilot — Sidepanel Controller (100% Unlocked, Zero Hardcoded Tokens)
(function () {
  'use strict';

  const DEFAULT_PROFILE = {
    fullName: 'Jordan Taylor',
    email: 'jordan.taylor@example.com',
    phone: '+1 (555) 010-2026',
    location: 'Austin, TX (Remote or Hybrid)',
    headline: 'Full-Stack & Automation Software Engineer',
    skills: 'TypeScript, JavaScript, Python, React, Node.js, REST APIs, Workflow Automation, SQL, Docker, Git',
    achievements: '• Built automated workflow pipelines connecting enterprise APIs.\n• Designed responsive web interfaces for engineering teams.'
  };

  let activeScrapedJob = null;

  const tabButtons = document.querySelectorAll('.nav-tab');
  const tabContents = document.querySelectorAll('.tab-content');
  const statusBanner = document.getElementById('statusBanner');
  const btnScanTab = document.getElementById('btnScanTab');
  const jobEmptyState = document.getElementById('jobEmptyState');
  const jobScrapedData = document.getElementById('jobScrapedData');
  const scrapedPortal = document.getElementById('scrapedPortal');
  const scrapedTime = document.getElementById('scrapedTime');
  const scrapedTitle = document.getElementById('scrapedTitle');
  const scrapedCompany = document.getElementById('scrapedCompany');
  const scrapedLocation = document.getElementById('scrapedLocation');
  const evaluationSection = document.getElementById('evaluationSection');
  const evalScore = document.getElementById('evalScore');
  const evalBadge = document.getElementById('evalBadge');
  const evalSummary = document.getElementById('evalSummary');
  const domainBar = document.getElementById('domainBar');
  const domainVal = document.getElementById('domainVal');
  const skillsBar = document.getElementById('skillsBar');
  const skillsVal = document.getElementById('skillsVal');
  const matchedChips = document.getElementById('matchedChips');
  const missingChips = document.getElementById('missingChips');
  const btnDraftForJob = document.getElementById('btnDraftForJob');
  const btnPrintCv = document.getElementById('btnPrintCv');
  const btnCopyLetter = document.getElementById('btnCopyLetter');
  const btnSaveProfile = document.getElementById('btnSaveProfile');
  const btnSyncProfileFromServer = document.getElementById('btnSyncProfileFromServer');
  const btnTrackJob = document.getElementById('btnTrackJob');
  const btnExportCsv = document.getElementById('btnExportCsv');
  const trackerList = document.getElementById('trackerList');
  const cliQuery = document.getElementById('cliQuery');
  const cliLocation = document.getElementById('cliLocation');
  const btnCliSearch = document.getElementById('btnCliSearch');
  const btnScanPageBatch = document.getElementById('btnScanPageBatch');
  const batchResultsWrap = document.getElementById('batchResultsWrap');
  const batchCountBadge = document.getElementById('batchCountBadge');
  const batchList = document.getElementById('batchList');
  const extServerLabel = document.getElementById('extServerLabel');
  const btnChangeServerUrl = document.getElementById('btnChangeServerUrl');

  function getServerBaseUrl() {
    return localStorage.getItem('nexhire_server_url') || 'http://localhost:3000';
  }

  function syncServerLabel() {
    if (extServerLabel) {
      extServerLabel.textContent = getServerBaseUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');
    }
  }
  syncServerLabel();

  if (btnChangeServerUrl) {
    btnChangeServerUrl.addEventListener('click', () => {
      const next = prompt('Enter NexHire Server URL:', getServerBaseUrl());
      if (next && next.trim()) {
        localStorage.setItem('nexhire_server_url', next.trim().replace(/\/$/, ''));
        syncServerLabel();
        pullProfileFromServer();
      }
    });
  }

  function showBanner(msg, type = 'info') {
    if (!statusBanner) return;
    statusBanner.textContent = msg;
    statusBanner.className = `status-banner ${type}`;
    statusBanner.style.display = 'flex';
    clearTimeout(statusBanner._timer);
    statusBanner._timer = setTimeout(() => { statusBanner.style.display = 'none'; }, 4000);
  }

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => { c.style.display = 'none'; });
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.style.display = 'block';
      if (btn.dataset.tab === 'trackerTab') renderTrackerList();
    });
  });

  function getProfile() {
    try {
      const saved = localStorage.getItem('nexhire_candidate_profile');
      return saved ? JSON.parse(saved) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  }

  function saveProfile(prof) {
    try {
      localStorage.setItem('nexhire_candidate_profile', JSON.stringify(prof));
    } catch {}
  }

  function syncProfileUI() {
    const p = getProfile();
    document.getElementById('profName').value = p.fullName || '';
    document.getElementById('profEmail').value = p.email || '';
    document.getElementById('profPhone').value = p.phone || '';
    document.getElementById('profLocation').value = p.location || '';
    document.getElementById('profHeadline').value = p.headline || '';
    document.getElementById('profSkills').value = p.skills || '';
    document.getElementById('profAchievements').value = p.achievements || '';
    document.getElementById('cvName').textContent = p.fullName || 'Candidate Name';
    document.getElementById('cvContact').textContent = [p.location, p.email, p.phone].filter(Boolean).join(' • ');
  }

  async function pullProfileFromServer() {
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/profile`);
      if (res.ok) {
        const p = await res.json();
        if (p && p.fullName) {
          saveProfile(p);
          syncProfileUI();
          showBanner('✓ Synced profile from local NexHire server', 'success');
        }
      }
    } catch {}
  }

  if (btnSyncProfileFromServer) {
    btnSyncProfileFromServer.addEventListener('click', pullProfileFromServer);
  }

  btnSaveProfile.addEventListener('click', async () => {
    const updated = {
      fullName: document.getElementById('profName').value.trim(),
      email: document.getElementById('profEmail').value.trim(),
      phone: document.getElementById('profPhone').value.trim(),
      location: document.getElementById('profLocation').value.trim(),
      headline: document.getElementById('profHeadline').value.trim(),
      skills: document.getElementById('profSkills').value.trim(),
      achievements: document.getElementById('profAchievements').value.trim()
    };
    saveProfile(updated);
    syncProfileUI();
    try {
      await fetch(`${getServerBaseUrl()}/api/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
    } catch {}
    showBanner('✓ Profile saved!', 'success');
  });

  function hasTerm(text, term) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text);
  }

  function evaluateJob(job, profile) {
    const fullText = `${job.title} ${job.description || ''}`.toLowerCase();
    const profileCorpus = `${profile.headline || ''} ${profile.skills || ''}`.toLowerCase();
    const techCatalog = [
      'siemens polarion', 'polarion', 'alm', 'plm', 'requirements', 'workflows',
      'documentation', 'automotive', 'integration', 'web design', 'ui design',
      'agentic ai', 'automation', 'java', 'velocity', 'python', 'javascript',
      'typescript', 'react', 'node.js', 'fastapi', 'docker', 'kubernetes',
      'postgresql', 'sql', 'rest api', 'git', 'ci/cd', 'aws', 'html', 'css'
    ];
    const jobKeywords = techCatalog.filter(t => hasTerm(fullText, t));
    const titleLower = (job.title || '').toLowerCase();
    const isNonTech = ['sales', 'recruiter', 'telecaller', 'human resources'].some(t => titleLower.includes(t));
    const isTechTitle = ['developer', 'engineer', 'architect', 'polarion', 'alm', 'automation', 'designer', 'web', 'analyst'].some(t => titleLower.includes(t));

    if (isNonTech || (jobKeywords.length === 0 && !isTechTitle)) {
      return { score: 0.5, badge: 'DOMAIN MISMATCH', badgeClass: 'disqualified', summary: 'Non-technical role.', domainOverlap: 0, skillsOverlap: 0, matched: [], missing: ['Technical Domain'] };
    }

    const matched = [];
    const missing = [];
    jobKeywords.forEach(kw => {
      if (hasTerm(profileCorpus, kw)) matched.push(kw.toUpperCase());
      else missing.push(kw.toUpperCase());
    });
    const ratio = (matched.length + missing.length) > 0 ? matched.length / (matched.length + missing.length) : 0.5;
    let score = 1.6 + ratio * 3.3;
    if (isTechTitle && matched.length >= 2) score = Math.max(score, 4.1);
    score = Number(Math.min(5.0, Math.max(1.0, score)).toFixed(1));
    return {
      score,
      badge: score >= 4.0 ? '★ STRONG FIT' : 'SOLID CORE FIT',
      badgeClass: score >= 4.0 ? 'strong' : 'moderate',
      summary: `Matches ${matched.length} tracked requirements.`,
      domainOverlap: isTechTitle ? 90 : 55,
      skillsOverlap: Math.round(ratio * 100),
      matched: [...new Set(matched)],
      missing: [...new Set(missing)]
    };
  }

  btnScanTab.addEventListener('click', () => {
    if (typeof chrome === 'undefined' || !chrome.tabs) {
      return showBanner('Open inside Chrome extension sidepanel.', 'error');
    }
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs?.[0]) return showBanner('No active tab.', 'error');
      chrome.tabs.sendMessage(tabs[0].id, { action: 'SCRAPE_CURRENT_PAGE' }, (res) => {
        if (chrome.runtime.lastError || !res || res.isNotJob || !res.title) {
          return showBanner('Open a job posting page first.', 'error');
        }
        finishScan(res);
      });
    });
  });

  function finishScan(job) {
    activeScrapedJob = job;
    jobEmptyState.style.display = 'none';
    jobScrapedData.style.display = 'block';
    scrapedPortal.textContent = job.portal || 'Web';
    scrapedTime.textContent = 'Active Tab';
    scrapedTitle.textContent = job.title;
    scrapedCompany.textContent = job.company || 'Employer';
    scrapedLocation.textContent = job.location || 'Remote';

    const ev = evaluateJob(job, getProfile());
    evaluationSection.style.display = 'block';
    evalScore.textContent = ev.score.toFixed(1);
    evalBadge.textContent = ev.badge;
    evalBadge.className = `verdict-tag ${ev.badgeClass}`;
    evalSummary.textContent = ev.summary;
    domainBar.style.width = `${ev.domainOverlap}%`;
    domainVal.textContent = `${ev.domainOverlap}%`;
    skillsBar.style.width = `${ev.skillsOverlap}%`;
    skillsVal.textContent = `${ev.skillsOverlap}%`;

    matchedChips.innerHTML = ev.matched.length ? ev.matched.map(s => `<span class="chip chip-matched">${s}</span>`).join('') : '<span class="chip chip-missing">None</span>';
    missingChips.innerHTML = ev.missing.length ? ev.missing.map(s => `<span class="chip chip-missing">${s}</span>`).join('') : '<span class="chip chip-matched">No critical gaps</span>';
    showBanner(`✓ Scanned: ${job.title}`, 'success');
  }

  btnCliSearch.addEventListener('click', async () => {
    const q = cliQuery.value.trim() || 'Software Engineer';
    const loc = cliLocation.value.trim() || 'Remote';
    btnCliSearch.disabled = true;
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/search?q=${encodeURIComponent(q)}&location=${encodeURIComponent(loc)}&limit=15`);
      const data = await res.json();
      renderBatchResults(data.jobs || []);
      showBanner(`✓ Loaded ${(data.jobs || []).length} live jobs`, 'success');
    } catch {
      showBanner('Local NexHire server unreachable. Start npm start on localhost:3000.', 'error');
    } finally {
      btnCliSearch.disabled = false;
    }
  });

  if (btnScanPageBatch) {
    btnScanPageBatch.addEventListener('click', () => {
      showBanner('Use "Search Jobs" to pull multi-portal roles from NexHire server.', 'info');
    });
  }

  function renderBatchResults(jobs) {
    const profile = getProfile();
    batchResultsWrap.style.display = 'block';
    batchCountBadge.textContent = `${jobs.length} Jobs`;
    batchList.innerHTML = '';
    jobs.forEach(j => {
      const ev = j.eval || evaluateJob(j, profile);
      const row = document.createElement('div');
      row.className = 'batch-item';
      row.innerHTML = `
        <div class="batch-item-left">
          <div class="batch-item-title">${j.title}</div>
          <div class="batch-item-meta">${j.company} • ${j.location}</div>
        </div>
        <div class="batch-item-right">
          <span class="batch-item-score ${ev.score >= 4 ? 'score-strong' : 'score-mod'}">${Number(ev.score).toFixed(1)}</span>
          <button class="btn-mini btn-select-job">Inspect</button>
        </div>
      `;
      row.querySelector('.btn-select-job').addEventListener('click', () => {
        document.querySelector('[data-tab="radarTab"]').click();
        finishScan(j);
      });
      batchList.appendChild(row);
    });
  }

  btnDraftForJob.addEventListener('click', async () => {
    if (!activeScrapedJob) return showBanner('Scan or select a job first!', 'error');
    document.querySelector('[data-tab="cvTab"]').click();
    const prof = getProfile();
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/tailor`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job: activeScrapedJob, profile: prof, tone: 'executive' })
      });
      const data = await res.json();
      document.getElementById('cvSummary').textContent = data.summary || prof.headline;
      document.getElementById('coverLetterText').value = data.letter || '';
      showBanner('✓ Tailored via NexHire server!', 'success');
    } catch {
      document.getElementById('cvSummary').textContent = `${prof.headline} targeting ${activeScrapedJob.title} at ${activeScrapedJob.company}.`;
      document.getElementById('coverLetterText').value = `Dear Hiring Team,\n\nI am excited to apply for ${activeScrapedJob.title} at ${activeScrapedJob.company}.\n\nSincerely,\n${prof.fullName}`;
      showBanner('✓ Generated offline fallback draft.', 'info');
    }
  });

  btnPrintCv.addEventListener('click', () => window.print());
  btnCopyLetter.addEventListener('click', () => {
    navigator.clipboard.writeText(document.getElementById('coverLetterText').value);
    showBanner('✓ Cover letter copied!', 'success');
  });

  function getTrackerRows() {
    try { return JSON.parse(localStorage.getItem('nexhire_tracker_rows') || '[]'); } catch { return []; }
  }

  function renderTrackerList() {
    const rows = getTrackerRows();
    if (!rows.length) {
      trackerList.innerHTML = '<div class="empty-state">No jobs tracked yet.</div>';
      return;
    }
    trackerList.innerHTML = '';
    rows.slice().reverse().forEach((r, idx) => {
      const item = document.createElement('div');
      item.className = 'tracker-item';
      item.innerHTML = `
        <div><div class="tracker-role">${r.title}</div><div class="tracker-comp-meta">${r.company} • ${r.date}</div></div>
        <div style="display:flex;gap:8px;align-items:center;"><span class="tracker-tag">${r.score} Fit</span><button class="btn-mini btn-del-track" data-index="${rows.length - 1 - idx}">✕</button></div>
      `;
      item.querySelector('.btn-del-track').addEventListener('click', (e) => {
        const cur = getTrackerRows();
        cur.splice(Number(e.target.dataset.index), 1);
        localStorage.setItem('nexhire_tracker_rows', JSON.stringify(cur));
        renderTrackerList();
      });
      trackerList.appendChild(item);
    });
  }

  btnTrackJob.addEventListener('click', async () => {
    if (!activeScrapedJob) return showBanner('Scan a job first!', 'error');
    const row = {
      date: new Date().toISOString().slice(0, 10),
      company: activeScrapedJob.company,
      role: activeScrapedJob.title,
      title: activeScrapedJob.title,
      url: activeScrapedJob.url || '#',
      score: evalScore.textContent || '4.0'
    };
    const stored = getTrackerRows();
    stored.push(row);
    localStorage.setItem('nexhire_tracker_rows', JSON.stringify(stored));
    try {
      await fetch(`${getServerBaseUrl()}/api/tracker`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(row)
      });
    } catch {}
    showBanner('✓ Saved to Tracker!', 'success');
  });

  btnExportCsv.addEventListener('click', () => {
    const rows = getTrackerRows();
    if (!rows.length) return showBanner('No rows yet.', 'info');
    const csv = 'date,company,role,score,url\n' + rows.map(r => `"${r.date}","${r.company}","${r.title}","${r.score}","${r.url}"`).join('\n');
    navigator.clipboard.writeText(csv);
    showBanner('✓ Copied CSV!', 'success');
  });

  syncProfileUI();
  pullProfileFromServer();
})();
