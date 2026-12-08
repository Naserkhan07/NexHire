// NexHire Web Studio — Frontend Controller (100% Unlocked Open-Source Career Suite)
(function () {
  'use strict';

  let activeJobDetail = null;
  let candidateProfile = null;
  let lastInterviewPrepText = '';
  let selectedTone = 'executive';
  let interviewCardsData = [];
  let currentTrackerFilter = 'all';
  let allTrackerRows = [];

  const navBtns = document.querySelectorAll('.nav-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');
  const toast = document.getElementById('toast');

  // Search Elements
  const searchForm = document.getElementById('searchForm');
  const inputQuery = document.getElementById('inputQuery');
  const inputLocation = document.getElementById('inputLocation');
  const selectRemote = document.getElementById('selectRemote');
  const selectPortal = document.getElementById('selectPortal');
  const selectLimit = document.getElementById('selectLimit');
  const btnRunSearch = document.getElementById('btnRunSearch');
  const btnAutoHunt = document.getElementById('btnAutoHunt');
  const searchLoading = document.getElementById('searchLoading');
  const jobsGrid = document.getElementById('jobsGrid');
  const resultsCount = document.getElementById('resultsCount');
  const directJobId = document.getElementById('directJobId');
  const btnLoadDirectId = document.getElementById('btnLoadDirectId');
  const btnOpenPasteModal = document.getElementById('btnOpenPasteModal');
  const btnExportCsv = document.getElementById('btnExportCsv');
  const btnExportJson = document.getElementById('btnExportJson');

  // Detail Elements
  const detTitle = document.getElementById('detTitle');
  const detCompany = document.getElementById('detCompany');
  const detLocation = document.getElementById('detLocation');
  const detSeniority = document.getElementById('detSeniority');
  const detEmployment = document.getElementById('detEmployment');
  const detIndustries = document.getElementById('detIndustries');
  const detStatus = document.getElementById('detStatus');
  const detDescription = document.getElementById('detDescription');
  const detLiveUrl = document.getElementById('detLiveUrl');
  const detScore = document.getElementById('detScore');
  const detVerdictBadge = document.getElementById('detVerdictBadge');
  const detVerdictSummary = document.getElementById('detVerdictSummary');
  const detMatchedChips = document.getElementById('detMatchedChips');
  const detMissingChips = document.getElementById('detMissingChips');
  const detSalaryBody = document.getElementById('detSalaryBody');
  const btnTailorFromDetail = document.getElementById('btnTailorFromDetail');
  const btnInterviewFromDetail = document.getElementById('btnInterviewFromDetail');
  const btnTrackFromDetail = document.getElementById('btnTrackFromDetail');

  // Salary Explorer
  const salarySearchInput = document.getElementById('salarySearchInput');
  const btnSearchSalary = document.getElementById('btnSearchSalary');
  const salarySearchResult = document.getElementById('salarySearchResult');

  // Custom Paste Elements
  const customPasteCard = document.getElementById('customPasteCard');
  const btnCloseCustomPaste = document.getElementById('btnCloseCustomPaste');
  const btnTogglePasteFromDetail = document.getElementById('btnTogglePasteFromDetail');
  const btnSubmitCustomJob = document.getElementById('btnSubmitCustomJob');
  const customTitle = document.getElementById('customTitle');
  const customCompany = document.getElementById('customCompany');
  const customLocation = document.getElementById('customLocation');
  const customUrl = document.getElementById('customUrl');
  const customDesc = document.getElementById('customDesc');

  // CV & Letter Elements
  const cvName = document.getElementById('cvName');
  const cvContact = document.getElementById('cvContact');
  const cvLinks = document.getElementById('cvLinks');
  const cvSummary = document.getElementById('cvSummary');
  const cvSkills = document.getElementById('cvSkills');
  const cvAchievements = document.getElementById('cvAchievements');
  const letterTargetRole = document.getElementById('letterTargetRole');
  const letterTargetComp = document.getElementById('letterTargetComp');
  const letterProviderBadge = document.getElementById('letterProviderBadge');
  const letterTextarea = document.getElementById('letterTextarea');
  const btnPrintPdf = document.getElementById('btnPrintPdf');
  const btnDownloadTex = document.getElementById('btnDownloadTex');
  const btnDownloadMd = document.getElementById('btnDownloadMd');
  const btnCopyResumeText = document.getElementById('btnCopyResumeText');
  const btnCopyCoverLetter = document.getElementById('btnCopyCoverLetter');
  const btnRegenerateAi = document.getElementById('btnRegenerateAi');
  const btnInterviewFromCv = document.getElementById('btnInterviewFromCv');
  const toneBtns = document.querySelectorAll('.btn-tone');

  // Interview Studio Elements
  const prepTargetTitle = document.getElementById('prepTargetTitle');
  const prepTargetCompany = document.getElementById('prepTargetCompany');
  const prepLoading = document.getElementById('prepLoading');
  const prepRenderedContent = document.getElementById('prepRenderedContent');
  const btnGenerateInterviewNow = document.getElementById('btnGenerateInterviewNow');
  const btnCopyInterviewPrep = document.getElementById('btnCopyInterviewPrep');
  const btnChooseAnotherJobForPrep = document.getElementById('btnChooseAnotherJobForPrep');
  const prepFilterBtns = document.querySelectorAll('.btn-prep-filter');

  // Upskill Hub Elements
  const upskillGapsGrid = document.getElementById('upskillGapsGrid');
  const roadmapTimeline = document.getElementById('roadmapTimeline');
  const btnRefreshUpskill = document.getElementById('btnRefreshUpskill');

  // Tracker Elements
  const trackerTableBody = document.getElementById('trackerTableBody');
  const btnCopyAllCsv = document.getElementById('btnCopyAllCsv');
  const statTotalApps = document.getElementById('statTotalApps');
  const statActiveApps = document.getElementById('statActiveApps');
  const statInterviews = document.getElementById('statInterviews');
  const statConvRate = document.getElementById('statConvRate');

  // Followup Modal Elements
  const followupModal = document.getElementById('followupModal');
  const followupModalTitle = document.getElementById('followupModalTitle');
  const followupModalSubtitle = document.getElementById('followupModalSubtitle');
  const followupSubject = document.getElementById('followupSubject');
  const followupBody = document.getElementById('followupBody');
  const btnCloseFollowupModal = document.getElementById('btnCloseFollowupModal');
  const btnCopyFollowupNote = document.getElementById('btnCopyFollowupNote');

  // Profile Elements
  const profileForm = document.getElementById('profileForm');
  const profFullName = document.getElementById('profFullName');
  const profEmail = document.getElementById('profEmail');
  const profPhone = document.getElementById('profPhone');
  const profLocation = document.getElementById('profLocation');
  const profHeadline = document.getElementById('profHeadline');
  const profSkills = document.getElementById('profSkills');
  const profAchievements = document.getElementById('profAchievements');
  const btnLoadSampleProfile = document.getElementById('btnLoadSampleProfile');
  const resumeRawPaste = document.getElementById('resumeRawPaste');
  const btnParseResumeText = document.getElementById('btnParseResumeText');

  // AI Settings, Theme Switcher & Extension Modals
  const btnCycleTheme = document.getElementById('btnCycleTheme');
  const themeIcon = document.getElementById('themeIcon');
  const themeLabel = document.getElementById('themeLabel');
  const THEMES = [
    { id: 'aurora', label: 'Aurora', icon: '✨' },
    { id: 'emerald', label: 'Emerald', icon: '🌿' },
    { id: 'amber', label: 'Amber', icon: '🔥' },
    { id: 'daylight', label: 'Light', icon: '☀️' }
  ];

  function applyTheme(themeId) {
    const t = THEMES.find(x => x.id === themeId) || THEMES[0];
    document.documentElement.setAttribute('data-theme', t.id);
    if (themeIcon) themeIcon.textContent = t.icon;
    if (themeLabel) themeLabel.textContent = t.label;
    try { localStorage.setItem('nexhire_theme', t.id); } catch {}
  }

  applyTheme(localStorage.getItem('nexhire_theme') || 'aurora');
  if (btnCycleTheme) {
    btnCycleTheme.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'aurora';
      const idx = THEMES.findIndex(x => x.id === cur);
      const next = THEMES[(idx + 1) % THEMES.length];
      applyTheme(next.id);
      showToast(`Theme switched to ${next.icon} ${next.label}`);
    });
  }

  const btnOpenAiSettings = document.getElementById('btnOpenAiSettings');
  const aiSettingsModal = document.getElementById('aiSettingsModal');
  const btnCloseAiSettings = document.getElementById('btnCloseAiSettings');
  const btnSaveAiSettings = document.getElementById('btnSaveAiSettings');
  const navAiStatus = document.getElementById('navAiStatus');
  const btnOpenExtModal = document.getElementById('btnOpenExtModal');
  const extInstallModal = document.getElementById('extInstallModal');
  const btnCloseExtModal = document.getElementById('btnCloseExtModal');

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, isError = false) {
    if (!toast) return;
    toast.textContent = msg;
    toast.style.borderColor = isError ? 'rgba(239, 68, 68, 0.4)' : 'rgba(56, 189, 248, 0.4)';
    toast.style.color = isError ? '#f87171' : '#38bdf8';
    toast.style.background = isError ? 'rgba(239, 68, 68, 0.15)' : 'rgba(56, 189, 248, 0.15)';
    toast.style.display = 'block';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.display = 'none'; }, 4000);
  }

  function switchTab(tabId) {
    navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    tabPanes.forEach(p => {
      const active = p.id === tabId;
      p.style.display = active ? 'block' : 'none';
      p.classList.toggle('active', active);
    });
    if (tabId === 'tabTracker') {
      loadTracker();
      loadPipelineAnalytics();
    }
    if (tabId === 'tabUpskill') loadUpskillData();
    if (tabId === 'tabProfile') loadProfile();
    if (tabId === 'tabInterview' && !lastInterviewPrepText && activeJobDetail) {
      generateInterviewPrep();
    }
  }

  navBtns.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

  // Extension & AI Settings Modals
  if (btnOpenExtModal) btnOpenExtModal.addEventListener('click', () => { extInstallModal.style.display = 'flex'; });
  if (btnCloseExtModal) btnCloseExtModal.addEventListener('click', () => { extInstallModal.style.display = 'none'; });
  if (extInstallModal) extInstallModal.addEventListener('click', (e) => { if (e.target === extInstallModal) extInstallModal.style.display = 'none'; });

  async function loadAiSettings() {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      document.getElementById('settingAiProvider').value = data.aiProvider || 'auto';
      document.getElementById('settingGeminiModel').value = data.geminiModel || 'gemini-2.0-flash';
      document.getElementById('settingOllamaUrl').value = data.ollamaUrl || 'http://localhost:11434';
      document.getElementById('settingOllamaModel').value = data.ollamaModel || 'llama3.2';
      const badge = document.getElementById('settingStatusBadge');
      if (data.hasGeminiKey) {
        badge.textContent = `✓ Gemini key saved (${data.geminiKeyPreview})`;
        navAiStatus.textContent = `Unlimited • Gemini Ready`;
      } else if (data.aiProvider === 'ollama') {
        badge.textContent = `✓ Ollama (${data.ollamaModel})`;
        navAiStatus.textContent = `Unlimited • Ollama (${data.ollamaModel})`;
      } else {
        badge.textContent = 'Using built-in templates (optional: add Gemini or Ollama)';
        navAiStatus.textContent = 'Unlimited • Local Mode';
      }
    } catch {}
  }

  if (btnOpenAiSettings) {
    btnOpenAiSettings.addEventListener('click', () => {
      loadAiSettings();
      aiSettingsModal.style.display = 'flex';
    });
  }
  if (btnCloseAiSettings) btnCloseAiSettings.addEventListener('click', () => { aiSettingsModal.style.display = 'none'; });
  if (aiSettingsModal) aiSettingsModal.addEventListener('click', (e) => { if (e.target === aiSettingsModal) aiSettingsModal.style.display = 'none'; });

  if (btnSaveAiSettings) {
    btnSaveAiSettings.addEventListener('click', async () => {
      const payload = {
        aiProvider: document.getElementById('settingAiProvider').value,
        geminiModel: document.getElementById('settingGeminiModel').value.trim(),
        ollamaUrl: document.getElementById('settingOllamaUrl').value.trim(),
        ollamaModel: document.getElementById('settingOllamaModel').value.trim()
      };
      const keyVal = document.getElementById('settingGeminiKey').value.trim();
      if (keyVal) payload.geminiApiKey = keyVal;

      try {
        const res = await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Save failed');
        document.getElementById('settingGeminiKey').value = '';
        await loadAiSettings();
        showToast('✓ AI settings saved locally!');
        aiSettingsModal.style.display = 'none';
      } catch (e) {
        showToast(e.message, true);
      }
    });
  }

  // Presets
  document.querySelectorAll('.btn-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      inputQuery.value = tag.dataset.q;
      inputLocation.value = tag.dataset.loc;
      executeSearch();
    });
  });

  // Job Radar Search
  async function executeSearch() {
    const q = inputQuery.value.trim() || 'Software Engineer';
    const loc = inputLocation.value.trim() || 'Remote';
    const remote = selectRemote.value;
    const portal = selectPortal ? selectPortal.value : 'all';
    const limit = parseInt(selectLimit.value, 10) || 25;

    searchLoading.style.display = 'block';
    jobsGrid.innerHTML = '';
    resultsCount.textContent = 'Scanning...';
    btnRunSearch.disabled = true;

    try {
      const url = `/api/search?q=${encodeURIComponent(q)}&location=${encodeURIComponent(loc)}&remote=${remote}&portal=${portal}&limit=${limit}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      window._lastScannedJobs = data.jobs || [];
      renderJobCards(data.jobs || []);
      resultsCount.textContent = `${data.jobs.length} Roles Found`;
      showToast(`✓ Evaluated ${data.jobs.length} live jobs!`);
    } catch (e) {
      showToast(`Search notice: ${e.message}`, true);
      resultsCount.textContent = 'Search failed';
    } finally {
      searchLoading.style.display = 'none';
      btnRunSearch.disabled = false;
    }
  }

  if (btnAutoHunt) {
    btnAutoHunt.addEventListener('click', async () => {
      searchLoading.style.display = 'block';
      jobsGrid.innerHTML = '';
      resultsCount.textContent = 'Auto-hunting from profile...';
      btnAutoHunt.disabled = true;
      try {
        const loc = inputLocation.value.trim();
        const limit = parseInt(selectLimit.value, 10) || 25;
        const res = await fetch(`/api/auto-hunt?location=${encodeURIComponent(loc)}&limit=${limit}`);
        const data = await res.json();
        window._lastScannedJobs = data.jobs || [];
        renderJobCards(data.jobs || []);
        resultsCount.textContent = `${data.jobs.length} Roles Matched`;
        showToast(`✨ Auto-Hunt queried: ${(data.queries || []).join(', ')}`);
      } catch (e) {
        showToast(e.message, true);
      } finally {
        searchLoading.style.display = 'none';
        btnAutoHunt.disabled = false;
      }
    });
  }

  selectLimit.addEventListener('change', executeSearch);
  selectRemote.addEventListener('change', executeSearch);
  if (selectPortal) selectPortal.addEventListener('change', executeSearch);
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    executeSearch();
  });

  function renderJobCards(jobs) {
    jobsGrid.innerHTML = '';
    if (jobs.length === 0) {
      jobsGrid.innerHTML = `<div class="card" style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 36px;">No live roles found for that filter. Try broadening your keyword, setting Location to "Remote" or "All Modes", or switching portal source.</div>`;
      return;
    }

    jobs.forEach(item => {
      const card = document.createElement('div');
      card.className = 'job-card-item';
      const ev = item.eval || { score: 4.0, badge: 'MATCH', summary: '', matched: [], missing: [] };
      let scoreClass = 'score-strong';
      if (ev.score < 2.5) scoreClass = 'score-disqualified';
      else if (ev.score < 4.0) scoreClass = 'score-moderate';

      const matchedChipsHtml = (ev.matched || []).slice(0, 3).map(s => `<span class="mini-chip chip-match">${escapeHtml(s)}</span>`).join('');
      const missingChipsHtml = (ev.missing || []).slice(0, 2).map(s => `<span class="mini-chip chip-gap">${escapeHtml(s)}</span>`).join('');

      card.innerHTML = `
        <div class="job-card-inner">
          <div class="job-card-top">
            <div class="job-card-header-meta">
              <div class="card-meta-chips">
                <span class="source-badge">${escapeHtml(item.source || 'Live')}</span>
                <span class="salary-card-pill">${escapeHtml(item.salary?.baseline || 'Market Median')}</span>
                ${item.ambitionbox ? `<span class="ambitionbox-pill">★ ${escapeHtml(item.ambitionbox.rating)}</span>` : ''}
                ${item.audit ? `<span class="trust-badge-pill">🛡️ Verified</span>` : ''}
              </div>
              <h4 class="card-role-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h4>
              <div class="card-comp-row">
                <span class="card-comp-name">${escapeHtml(item.company || 'Direct Employer')}</span>
                <span class="card-comp-dot">•</span>
                <span class="card-loc-name">${escapeHtml(item.location || 'Remote')}</span>
              </div>
            </div>
            <div class="score-container">
              <div class="score-pill ${scoreClass}">
                <span class="score-dot"></span>
                <span>${Number(ev.score).toFixed(1)}</span>
              </div>
            </div>
          </div>
          <p class="card-summary-text">${escapeHtml(ev.summary)}</p>
          <div class="card-chips-row">${matchedChipsHtml}${missingChipsHtml}</div>
        </div>
        <div class="card-btn-row">
          <button class="btn btn-secondary btn-sm btn-inspect-job" data-id="${escapeHtml(item.id)}">Inspect Fit</button>
          <button class="btn btn-primary btn-sm btn-tailor-job" data-id="${escapeHtml(item.id)}">⚡ Tailor CV</button>
          <button class="btn-icon-action btn-quick-track" data-id="${escapeHtml(item.id)}" title="Save to Pipeline Tracker">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
          </button>
          <a href="${escapeHtml(item.url || '#')}" target="_blank" class="btn-icon-action" title="Open Original Posting">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </a>
        </div>
      `;

      card.querySelector('.btn-inspect-job').addEventListener('click', () => loadJobDetails(item.id));
      card.querySelector('.btn-tailor-job').addEventListener('click', async () => {
        await loadJobDetails(item.id, false);
        triggerTailorFlow();
      });
      card.querySelector('.btn-quick-track').addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          await fetch('/api/tracker', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              date: new Date().toISOString().split('T')[0],
              company: item.company || 'Employer',
              role: item.title,
              source: item.source || 'NexHire',
              score: Number(ev.score || 4.0).toFixed(1),
              url: item.url || '#'
            })
          });
          showToast(`✓ Saved "${item.title}" to Pipeline!`);
        } catch {
          showToast('Could not track role', true);
        }
      });

      jobsGrid.appendChild(card);
    });
  }

  async function loadJobDetails(jobId, shouldSwitchTab = true) {
    showToast(`Loading job details...`);
    try {
      const res = await fetch(`/api/job/${encodeURIComponent(jobId)}`);
      if (!res.ok) throw new Error(`Could not load job #${jobId}`);
      const data = await res.json();
      applyJobDataToUi(data, shouldSwitchTab);
    } catch (e) {
      showToast(e.message, true);
    }
  }

  function applyJobDataToUi(data, shouldSwitchTab = true) {
    activeJobDetail = data;
    const job = data.job;
    const ev = data.eval;
    const sal = data.salary;

    if (detTitle) detTitle.textContent = job.title;
    if (detCompany) detCompany.textContent = job.company;
    if (detLocation) detLocation.textContent = job.location;
    if (detSeniority) detSeniority.textContent = job.seniority || 'Mid-Senior Level';
    if (detEmployment) detEmployment.textContent = job.employmentType || 'Full-time';
    if (detIndustries) detIndustries.textContent = job.industries || 'Technology';
    if (detStatus) detStatus.textContent = job.isActive !== false ? '● Active Posting' : '○ Closed / Expired';
    if (detDescription) detDescription.textContent = job.description || 'Full details available on posting link.';
    if (detLiveUrl) detLiveUrl.href = job.url || '#';

    if (detScore) detScore.textContent = Number(ev.score).toFixed(1);
    if (detVerdictBadge) {
      detVerdictBadge.textContent = ev.badge;
      detVerdictBadge.className = `score-badge ${ev.badgeClass === 'disqualified' ? 'text-warning' : ''}`;
    }
    if (detVerdictSummary) detVerdictSummary.textContent = ev.summary;

    const dims = ev.dimensions || { technical: 50, experience: 80, behavioral: 85, career: 70 };
    const dimMap = [
      ['dimTechVal', 'dimTechBar', dims.technical],
      ['dimExpVal', 'dimExpBar', dims.experience],
      ['dimBehVal', 'dimBehBar', dims.behavioral],
      ['dimCareerVal', 'dimCareerBar', dims.career]
    ];
    dimMap.forEach(([vId, bId, val]) => {
      const vEl = document.getElementById(vId);
      const bEl = document.getElementById(bId);
      if (vEl && bEl) {
        vEl.textContent = `${val}%`;
        bEl.style.width = `${val}%`;
      }
    });

    if (detMatchedChips) {
      detMatchedChips.innerHTML = (ev.matched && ev.matched.length > 0)
        ? ev.matched.map(m => `<span class="chip chip-matched">${escapeHtml(m)}</span>`).join('')
        : '<span class="chip chip-missing">None</span>';
    }
    if (detMissingChips) {
      detMissingChips.innerHTML = (ev.missing && ev.missing.length > 0)
        ? ev.missing.map(m => `<span class="chip chip-missing">${escapeHtml(m)}</span>`).join('')
        : '<span class="chip chip-matched">Zero Critical Gaps</span>';
    }

    if (detSalaryBody && sal) {
      detSalaryBody.innerHTML = `
        <div class="salary-row"><span>Target Comp Baseline:</span><span class="sal-val">${escapeHtml(sal.baseline)}</span></div>
        <div class="salary-row"><span>Market Comp Index:</span><span class="sal-val">${escapeHtml(sal.index)} (Base 100)</span></div>
        <div class="salary-row"><span>Benchmark Profile:</span><span class="sal-val">${escapeHtml(sal.role)}</span></div>
      `;
    }

    const amb = data.ambitionbox;
    const audit = data.audit;
    const detAmbitionBoxBody = document.getElementById('detAmbitionBoxBody');
    const detAmbitionBadge = document.getElementById('detAmbitionBadge');
    const detAuditBadge = document.getElementById('detAuditBadge');

    if (detAmbitionBoxBody && amb) {
      if (detAmbitionBadge) detAmbitionBadge.textContent = `★ ${amb.rating} ${amb.verified ? 'Verified' : 'Benchmark'}`;
      detAmbitionBoxBody.innerHTML = `
        <div class="salary-row"><span>Overall Rating:</span><span class="sal-val" style="color: #fbbf24; font-weight: 700;">★ ${escapeHtml(amb.rating)} / 5.0 (${escapeHtml(amb.reviews)})</span></div>
        <div class="salary-row"><span>Expected Range:</span><span class="sal-val" style="color: #34d399; font-weight: 700;">${escapeHtml(amb.ctcRange)}</span></div>
        <div class="salary-row"><span>Work-Life Balance:</span><span class="sal-val">${escapeHtml(amb.wlb)} / 5.0</span></div>
        <div class="salary-row"><span>Recommend:</span><span class="sal-val">${escapeHtml(amb.recommend)}</span></div>
      `;
    }

    if (detAuditBadge && audit) {
      detAuditBadge.style.color = audit.isSpam ? '#f87171' : '#34d399';
      detAuditBadge.style.background = audit.isSpam ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)';
      detAuditBadge.style.borderColor = audit.isSpam ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.25)';
      detAuditBadge.innerHTML = `${audit.isSpam ? '⚠️' : '🛡️'} <strong>${escapeHtml(audit.badgeText)}:</strong> ${escapeHtml(audit.reason)}`;
    }

    if (letterTargetRole) letterTargetRole.textContent = job.title;
    if (letterTargetComp) letterTargetComp.textContent = job.company;
    if (prepTargetTitle) prepTargetTitle.textContent = job.title;
    if (prepTargetCompany) prepTargetCompany.textContent = `${job.company} • ${job.location}`;
    lastInterviewPrepText = '';

    if (shouldSwitchTab) {
      switchTab('tabDetail');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  btnLoadDirectId.addEventListener('click', () => {
    const m = directJobId.value.trim().match(/(\d{6,})/);
    if (m) loadJobDetails(m[1]);
    else showToast('Please enter a valid 6+ digit LinkedIn Job ID or URL', true);
  });

  // Export Shortlist CSV / JSON
  if (btnExportCsv) {
    btnExportCsv.addEventListener('click', () => {
      const jobs = window._lastScannedJobs || [];
      if (jobs.length === 0) return showToast('Run a search first!', true);
      let csv = 'ID,Title,Company,Location,Source,FitScore,Date,URL\n';
      jobs.forEach(j => {
        csv += `"${j.id}","${(j.title || '').replace(/"/g, '""')}","${(j.company || '').replace(/"/g, '""')}","${(j.location || '').replace(/"/g, '""')}","${j.source || ''}","${(j.eval?.score || 4.0).toFixed(1)}","${j.date || ''}","${j.url || ''}"\n`;
      });
      downloadBlob(csv, `nexhire_shortlist_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
      showToast(`✓ Exported ${jobs.length} jobs to CSV!`);
    });
  }

  if (btnExportJson) {
    btnExportJson.addEventListener('click', () => {
      const jobs = window._lastScannedJobs || [];
      if (jobs.length === 0) return showToast('Run a search first!', true);
      downloadBlob(JSON.stringify(jobs, null, 2), `nexhire_shortlist_${Date.now()}.json`, 'application/json');
      showToast(`✓ Exported ${jobs.length} jobs to JSON!`);
    });
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (btnSearchSalary) {
    btnSearchSalary.addEventListener('click', async () => {
      const q = salarySearchInput.value.trim();
      if (!q) return;
      try {
        const res = await fetch(`/api/salary-benchmark?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        salarySearchResult.style.display = 'block';
        salarySearchResult.innerHTML = `<strong>${escapeHtml(data.name)}:</strong> ${escapeHtml(data.baseline)} (Index: ${escapeHtml(data.index)}) • ${escapeHtml(data.role)}`;
      } catch {
        salarySearchResult.style.display = 'block';
        salarySearchResult.textContent = 'Standard market benchmark.';
      }
    });
  }

  // Custom Paste
  function openCustomPaste() {
    switchTab('tabDetail');
    customPasteCard.style.display = 'block';
    customTitle.focus();
  }
  btnOpenPasteModal.addEventListener('click', openCustomPaste);
  btnTogglePasteFromDetail.addEventListener('click', () => {
    customPasteCard.style.display = customPasteCard.style.display === 'none' ? 'block' : 'none';
  });
  btnCloseCustomPaste.addEventListener('click', () => { customPasteCard.style.display = 'none'; });

  btnSubmitCustomJob.addEventListener('click', async () => {
    const title = customTitle.value.trim() || 'Custom Engineering Role';
    const company = customCompany.value.trim() || 'Direct Employer';
    const location = customLocation.value.trim() || 'Remote';
    const url = customUrl ? customUrl.value.trim() : '';
    const desc = customDesc.value.trim();
    if (!desc && !url) return showToast('Paste a job description or URL!', true);

    btnSubmitCustomJob.disabled = true;
    try {
      const res = await fetch('/api/evaluate-custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, company, location, url, description: desc })
      });
      const data = await res.json();
      applyJobDataToUi(data, true);
      customPasteCard.style.display = 'none';
      showToast(`✓ Evaluated "${data.job.title}" (${data.eval.score}/5.0)`);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      btnSubmitCustomJob.disabled = false;
    }
  });

  // Tailor CV & Cover Letter (Unlimited)
  toneBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      toneBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedTone = btn.dataset.tone;
      triggerTailorFlow();
    });
  });

  async function triggerTailorFlow() {
    if (!activeJobDetail) return showToast('Please inspect a job first!', true);
    switchTab('tabCV');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const job = activeJobDetail.job;
    letterTargetRole.textContent = job.title;
    letterTargetComp.textContent = job.company;
    btnRegenerateAi.disabled = true;
    btnRegenerateAi.textContent = '⏳ Generating...';

    try {
      const res = await fetch('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job, profile: candidateProfile, tone: selectedTone })
      });
      const data = await res.json();
      if (data.letter) letterTextarea.value = data.letter;
      if (data.summary) cvSummary.textContent = data.summary;
      if (letterProviderBadge && data.provider) letterProviderBadge.textContent = `Generated via ${data.provider}`;
      showToast('✓ Tailored ATS summary & cover letter ready!');
    } catch (e) {
      showToast('Failed to tailor document', true);
    } finally {
      btnRegenerateAi.disabled = false;
      btnRegenerateAi.textContent = '✨ Re-generate Tailored Letter';
    }
  }

  btnTailorFromDetail.addEventListener('click', triggerTailorFlow);
  btnRegenerateAi.addEventListener('click', triggerTailorFlow);
  btnPrintPdf.addEventListener('click', () => window.print());

  async function exportCvFormat(format) {
    try {
      const res = await fetch('/api/export-cv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: candidateProfile,
          job: activeJobDetail?.job || null,
          summary: cvSummary.textContent.trim(),
          format
        })
      });
      const data = await res.json();
      downloadBlob(data.content, data.filename, 'text/plain;charset=utf-8;');
      showToast(`✓ Downloaded ${data.filename}!`);
    } catch {
      showToast('Export failed', true);
    }
  }

  if (btnDownloadTex) btnDownloadTex.addEventListener('click', () => exportCvFormat('tex'));
  if (btnDownloadMd) btnDownloadMd.addEventListener('click', () => exportCvFormat('md'));

  btnCopyCoverLetter.addEventListener('click', () => {
    navigator.clipboard.writeText(letterTextarea.value);
    showToast('✓ Cover letter copied!');
  });

  btnCopyResumeText.addEventListener('click', () => {
    const text = `${cvName.textContent}\n${cvContact.textContent}\n\nSUMMARY:\n${cvSummary.textContent.trim()}\n\nSKILLS:\n${candidateProfile?.skills || ''}\n\nHIGHLIGHTS:\n${candidateProfile?.achievements || ''}`;
    navigator.clipboard.writeText(text);
    showToast('✓ ATS resume text copied!');
  });

  // Interview Prep Studio (Unlimited)
  async function generateInterviewPrep() {
    if (!activeJobDetail) return showToast('Please inspect a job first!', true);
    const job = activeJobDetail.job;
    prepLoading.style.display = 'block';
    prepRenderedContent.innerHTML = '';
    btnGenerateInterviewNow.disabled = true;

    try {
      const res = await fetch('/api/interview-prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job, profile: candidateProfile })
      });
      const data = await res.json();
      lastInterviewPrepText = data.prep || '';
      parseAndRenderInterviewCards(lastInterviewPrepText);
      showToast(`✓ Interview prep ready (${data.provider || 'Built-in'})!`);
    } catch {
      showToast('Failed to generate prep', true);
    } finally {
      prepLoading.style.display = 'none';
      btnGenerateInterviewNow.disabled = false;
    }
  }

  function parseAndRenderInterviewCards(rawText) {
    interviewCardsData = [];
    const lines = rawText.split('\n');
    let currentCategory = 'tech';
    let currentCard = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (/behavioral|star/i.test(line)) currentCategory = 'star';
      else if (/reverse|ask the/i.test(line)) currentCategory = 'reverse';
      else if (/technical|system/i.test(line)) currentCategory = 'tech';

      if (/^####\s+/i.test(line) || /^[0-9]+\.\s+\*\*/i.test(line)) {
        if (currentCard) interviewCardsData.push(currentCard);
        currentCard = {
          category: currentCategory,
          title: line.replace(/^####\s+/, '').replace(/^[0-9]+\.\s+/, '').replace(/\*\*/g, '').trim(),
          question: '',
          strategy: '',
          star: null,
          metric: ''
        };
        continue;
      }
      if (!currentCard && currentCategory === 'reverse' && /^[0-9]+\.\s+/.test(line)) {
        interviewCardsData.push({
          category: 'reverse',
          title: 'Strategic Reverse Question',
          question: line.replace(/^[0-9]+\.\s+/, '').replace(/\*\*/g, '').trim(),
          strategy: 'Signals structured technical thinking and stakeholder alignment.',
          star: null,
          metric: ''
        });
        continue;
      }
      if (currentCard) {
        if (/target question|question:/i.test(line)) {
          currentCard.question = line.replace(/.*(?:question:|\*\*target question:\*\*)\s*/i, '').replace(/\*+/g, '').trim();
        } else if (/situation:|task:|action:|result:/i.test(line)) {
          if (!currentCard.star) currentCard.star = { s: '', t: '', a: '', r: '' };
          if (/situation:/i.test(line)) currentCard.star.s = line.replace(/.*situation:\s*/i, '').replace(/\*+/g, '').trim();
          if (/task:/i.test(line)) currentCard.star.t = line.replace(/.*task:\s*/i, '').replace(/\*+/g, '').trim();
          if (/action:/i.test(line)) currentCard.star.a = line.replace(/.*action:\s*/i, '').replace(/\*+/g, '').trim();
          if (/result:/i.test(line)) currentCard.star.r = line.replace(/.*result:\s*/i, '').replace(/\*+/g, '').trim();
        } else if (/key (?:metrics|proof)/i.test(line)) {
          currentCard.metric = line.replace(/.*(?:metrics|proof points).*?:\s*/i, '').replace(/[\*"\\]/g, '').trim();
        } else {
          currentCard.strategy += (currentCard.strategy ? '<br>' : '') + escapeHtml(line.replace(/^[\*\•\-]\s*/, '')).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        }
      }
    }
    if (currentCard) interviewCardsData.push(currentCard);
    if (interviewCardsData.length === 0) {
      prepRenderedContent.innerHTML = `<div style="white-space: pre-wrap; line-height: 1.7; font-size: 13.5px; color: #e2e8f0;">${escapeHtml(rawText)}</div>`;
      return;
    }
    renderFilteredCards('all');
  }

  function renderFilteredCards(filterType) {
    prepRenderedContent.innerHTML = '';
    const filtered = interviewCardsData.filter(c => filterType === 'all' || c.category === filterType);
    if (filtered.length === 0) {
      prepRenderedContent.innerHTML = `<div class="card" style="text-align: center; color: var(--text-muted); padding: 24px;">No items in this category.</div>`;
      return;
    }
    filtered.forEach((card, idx) => {
      const cardEl = document.createElement('div');
      cardEl.className = 'interview-q-card';
      const badgeClass = card.category === 'star' ? 'q-badge q-badge-star' : (card.category === 'reverse' ? 'q-badge q-badge-rev' : 'q-badge');
      const badgeLabel = card.category === 'star' ? 'STAR Behavioral' : (card.category === 'reverse' ? 'Reverse Question' : 'Technical');
      let starHtml = '';
      if (card.star) {
        starHtml = `<div class="star-grid">
          <div class="star-card"><div class="star-card-label">S — Situation</div><div class="star-card-text">${escapeHtml(card.star.s)}</div></div>
          <div class="star-card"><div class="star-card-label">T — Task</div><div class="star-card-text">${escapeHtml(card.star.t)}</div></div>
          <div class="star-card"><div class="star-card-label">A — Action</div><div class="star-card-text">${escapeHtml(card.star.a)}</div></div>
          <div class="star-card"><div class="star-card-label">R — Result</div><div class="star-card-text">${escapeHtml(card.star.r)}</div></div>
        </div>`;
      }
      cardEl.innerHTML = `
        <div class="q-header-row"><span class="${badgeClass}">${badgeLabel}</span><div class="q-title-bold">#${idx + 1}: ${escapeHtml(card.title)}</div></div>
        ${card.question ? `<div class="q-target-box"><strong>Question:</strong> "${escapeHtml(card.question)}"</div>` : ''}
        ${card.strategy ? `<div class="q-strategy-box">${card.strategy}</div>` : ''}
        ${starHtml}
        ${card.metric ? `<div class="q-metric-pill">📈 ${escapeHtml(card.metric)}</div>` : ''}
      `;
      prepRenderedContent.appendChild(cardEl);
    });
  }

  prepFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      prepFilterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderFilteredCards(btn.dataset.filter);
    });
  });

  btnInterviewFromDetail.addEventListener('click', () => { switchTab('tabInterview'); generateInterviewPrep(); });
  btnInterviewFromCv.addEventListener('click', () => { switchTab('tabInterview'); generateInterviewPrep(); });
  btnGenerateInterviewNow.addEventListener('click', generateInterviewPrep);
  btnCopyInterviewPrep.addEventListener('click', () => {
    if (!lastInterviewPrepText) return showToast('Generate prep first!', true);
    navigator.clipboard.writeText(lastInterviewPrepText);
    showToast('✓ Interview Q&A copied!');
  });
  btnChooseAnotherJobForPrep.addEventListener('click', () => switchTab('tabSearch'));

  // Dynamic Upskill Hub
  async function loadUpskillData() {
    try {
      const res = await fetch('/api/upskill-analysis');
      const data = await res.json();
      upskillGapsGrid.innerHTML = '';
      (data.gaps || []).forEach(gap => {
        const card = document.createElement('div');
        card.className = 'gap-card';
        const pillClass = gap.priority === 'High' ? 'priority-high' : (gap.priority === 'Low' ? 'priority-low' : 'priority-med');
        card.innerHTML = `
          <div>
            <div class="gap-top">
              <div><div class="gap-name">${escapeHtml(gap.name)}</div><div class="gap-cat">${escapeHtml(gap.category)}</div></div>
              <span class="priority-pill ${pillClass}">${escapeHtml(gap.priority)}</span>
            </div>
            <p class="gap-reason">${escapeHtml(gap.reason)}</p>
          </div>
          <div class="gap-footer">
            <span class="gap-hours">⏱ ${escapeHtml(gap.hours)}</span>
            <a href="${escapeHtml(gap.link)}" target="_blank" class="btn btn-outline btn-sm">Docs ↗</a>
          </div>
        `;
        upskillGapsGrid.appendChild(card);
      });
      roadmapTimeline.innerHTML = '';
      (data.roadmap || []).forEach(step => {
        const row = document.createElement('div');
        row.className = 'roadmap-step';
        row.innerHTML = `<div class="step-week">${escapeHtml(step.week)}</div><div><div class="step-focus">${escapeHtml(step.focus)}</div><div class="step-obj">${escapeHtml(step.objective)}</div></div>`;
        roadmapTimeline.appendChild(row);
      });
    } catch {
      showToast('Failed to load upskill data', true);
    }
  }
  if (btnRefreshUpskill) btnRefreshUpskill.addEventListener('click', loadUpskillData);

  // Pipeline Tracker & Analytics
  async function loadPipelineAnalytics() {
    try {
      const res = await fetch('/api/pipeline-analytics');
      const data = await res.json();
      statTotalApps.textContent = data.total;
      statActiveApps.textContent = data.active;
      statInterviews.textContent = data.interviews;
      statConvRate.textContent = `${data.interviewRate}%`;
    } catch {}
  }

  async function loadTracker() {
    try {
      const res = await fetch('/api/tracker');
      const data = await res.json();
      allTrackerRows = data.applications || [];
      renderTrackerTable();
    } catch {
      showToast('Could not load tracker', true);
    }
  }

  document.querySelectorAll('.btn-stage-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-stage-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTrackerFilter = btn.dataset.stage;
      renderTrackerTable();
    });
  });

  function renderTrackerTable() {
    trackerTableBody.innerHTML = '';
    const filtered = allTrackerRows.filter(r => {
      const s = (r.status || 'applied').toLowerCase();
      if (currentTrackerFilter === 'all') return true;
      if (currentTrackerFilter === 'offer') return s === 'offer' || s === 'hired';
      if (currentTrackerFilter === 'rejected') return s === 'rejected' || s === 'no_response';
      return s === currentTrackerFilter;
    });

    if (filtered.length === 0) {
      trackerTableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 24px;">No applications in this stage.</td></tr>`;
      return;
    }

    filtered.slice().reverse().forEach(r => {
      const tr = document.createElement('tr');
      const st = (r.status || 'applied').toLowerCase();
      tr.innerHTML = `
        <td style="font-family: var(--font-mono); font-size: 11px;">${escapeHtml(r.date)}</td>
        <td style="font-weight: 600; color: var(--text-strong);">${escapeHtml(r.company)}</td>
        <td><a href="${escapeHtml(r.url || '#')}" target="_blank" style="color: var(--accent-cyan); text-decoration: none;">${escapeHtml(r.role)}</a></td>
        <td><strong style="color: #10b981; font-family: var(--font-mono);">${escapeHtml(r.score)}</strong></td>
        <td>
          <select class="status-select-control">
            <option value="applied" ${st === 'applied' ? 'selected' : ''}>Applied</option>
            <option value="interview" ${st === 'interview' ? 'selected' : ''}>Interview</option>
            <option value="offer" ${st === 'offer' ? 'selected' : ''}>Offer</option>
            <option value="hired" ${st === 'hired' ? 'selected' : ''}>Hired</option>
            <option value="rejected" ${st === 'rejected' ? 'selected' : ''}>Rejected</option>
            <option value="no_response" ${st === 'no_response' ? 'selected' : ''}>No Response</option>
          </select>
        </td>
        <td><input type="text" class="notes-inline-input" value="${escapeHtml(r.notes || '')}" placeholder="Add note..."></td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-secondary btn-sm btn-open-followup">✉ Follow-Up</button>
            <button class="btn btn-outline btn-sm btn-open-thankyou">🤝 Thanks</button>
            <button class="btn-del-row" title="Remove row">🗑️</button>
          </div>
        </td>
      `;

      tr.querySelector('.status-select-control').addEventListener('change', async (e) => {
        await fetch('/api/tracker', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rowIndex: r.rowIndex, status: e.target.value })
        });
        showToast(`✓ Updated ${r.company} to "${e.target.value}"`);
        loadTracker();
        loadPipelineAnalytics();
      });

      tr.querySelector('.notes-inline-input').addEventListener('change', async (e) => {
        await fetch('/api/tracker', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rowIndex: r.rowIndex, notes: e.target.value })
        });
        showToast(`✓ Saved note for ${r.company}`);
      });

      tr.querySelector('.btn-del-row').addEventListener('click', async () => {
        await fetch(`/api/tracker?index=${r.rowIndex}`, { method: 'DELETE' });
        showToast(`Removed ${r.company} from tracker`);
        loadTracker();
        loadPipelineAnalytics();
      });

      tr.querySelector('.btn-open-followup').addEventListener('click', () => openCommunicationModal(r.company, r.role, 'followup'));
      tr.querySelector('.btn-open-thankyou').addEventListener('click', () => openCommunicationModal(r.company, r.role, 'thank_you'));

      trackerTableBody.appendChild(tr);
    });
  }

  async function openCommunicationModal(company, role, type) {
    followupModal.style.display = 'flex';
    followupModalTitle.textContent = type === 'thank_you' ? `🤝 Thank-You Note: ${role}` : `✉ Follow-Up: ${role}`;
    followupModalSubtitle.textContent = `Targeted draft for ${company}`;
    const res = await fetch('/api/draft-followup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company, role, type })
    });
    const data = await res.json();
    followupSubject.value = data.subject || '';
    followupBody.value = data.draft || '';
  }

  btnCloseFollowupModal.addEventListener('click', () => { followupModal.style.display = 'none'; });
  btnCopyFollowupNote.addEventListener('click', () => {
    navigator.clipboard.writeText(`${followupSubject.value}\n\n${followupBody.value}`);
    showToast('✓ Draft copied!');
  });

  btnTrackFromDetail.addEventListener('click', async () => {
    if (!activeJobDetail) return showToast('Inspect a job first!', true);
    const job = activeJobDetail.job;
    await fetch('/api/tracker', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: new Date().toISOString().slice(0, 10),
        company: job.company,
        role: job.title,
        source: job.source || 'NexHire',
        score: Number(activeJobDetail.eval.score).toFixed(1),
        url: job.url || '#'
      })
    });
    showToast(`✓ Saved "${job.title}" to tracker!`);
    loadPipelineAnalytics();
  });

  btnCopyAllCsv.addEventListener('click', async () => {
    const res = await fetch('/api/tracker');
    const data = await res.json();
    const header = '"date","company","role","status","score","notes","url"\n';
    const body = (data.applications || []).map(r => `"${r.date}","${r.company}","${r.role}","${r.status}","${r.score}","${r.notes || ''}","${r.url}"`).join('\n');
    navigator.clipboard.writeText(header + body);
    showToast('✓ Tracker CSV copied!');
  });

  // Profile Vault & Resume Text Importer
  function syncResumePreviewFromProfile(prof) {
    if (!prof) return;
    if (cvName) cvName.textContent = prof.fullName || 'Candidate Name';
    if (cvContact) cvContact.textContent = [prof.location, prof.email, prof.phone].filter(Boolean).join(' • ');
    if (cvLinks) cvLinks.textContent = prof.headline || 'Candidate Profile';
    if (cvSummary && prof.headline) cvSummary.textContent = prof.headline;
    if (cvSkills) cvSkills.innerHTML = `<strong>Technical Stack:</strong> ${escapeHtml(prof.skills || '')}`;
    if (cvAchievements && prof.achievements) {
      const bullets = prof.achievements.split(/\r?\n/).map(l => l.replace(/^[•\-\*]\s*/, '').trim()).filter(Boolean);
      if (bullets.length > 0) {
        cvAchievements.innerHTML = bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('');
      }
    }
  }

  async function loadProfile() {
    try {
      const res = await fetch('/api/profile');
      candidateProfile = await res.json();
      profFullName.value = candidateProfile.fullName || '';
      profEmail.value = candidateProfile.email || '';
      profPhone.value = candidateProfile.phone || '';
      profLocation.value = candidateProfile.location || '';
      profHeadline.value = candidateProfile.headline || '';
      profSkills.value = candidateProfile.skills || '';
      profAchievements.value = candidateProfile.achievements || '';
      syncResumePreviewFromProfile(candidateProfile);
    } catch {
      showToast('Could not load profile', true);
    }
  }

  if (btnLoadSampleProfile) {
    btnLoadSampleProfile.addEventListener('click', async () => {
      const sample = {
        fullName: 'Jordan Taylor',
        email: 'jordan.taylor@example.com',
        phone: '+1 (555) 010-2026',
        location: 'Austin, TX (Remote or Hybrid)',
        headline: 'Full-Stack & Automation Software Engineer | TypeScript, Python, React, Workflows & APIs',
        skills: 'TypeScript, JavaScript, Python, React, Node.js, REST APIs, Workflow Automation, SQL, PostgreSQL, Docker, Git, CI/CD, Technical Documentation, UI Design',
        achievements: '• Built automated data and workflow pipelines connecting enterprise APIs with full audit traceability.\n• Designed responsive web interfaces and internal dashboards in React and TypeScript for engineering teams.\n• Collaborated directly with cross-functional stakeholders on requirements gathering, testing, and documentation.'
      };
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sample)
      });
      await loadProfile();
      showToast('✓ Loaded example profile!');
    });
  }

  if (btnParseResumeText) {
    btnParseResumeText.addEventListener('click', async () => {
      const text = resumeRawPaste.value.trim();
      if (!text) return showToast('Paste resume text first!', true);
      const res = await fetch('/api/parse-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: text })
      });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Parse failed', true);
      const p = data.profile;
      if (p.fullName) profFullName.value = p.fullName;
      if (p.email) profEmail.value = p.email;
      if (p.phone) profPhone.value = p.phone;
      if (p.location) profLocation.value = p.location;
      if (p.headline) profHeadline.value = p.headline;
      if (p.skills) profSkills.value = p.skills;
      if (p.achievements) profAchievements.value = p.achievements;
      showToast('✓ Extracted fields from resume text! Click "Save Profile Locally" to apply.');
    });
  }

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const updated = {
      fullName: profFullName.value.trim(),
      email: profEmail.value.trim(),
      phone: profPhone.value.trim(),
      location: profLocation.value.trim(),
      headline: profHeadline.value.trim(),
      skills: profSkills.value.trim(),
      achievements: profAchievements.value.trim()
    };
    await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated)
    });
    candidateProfile = updated;
    syncResumePreviewFromProfile(updated);
    showToast('✓ Profile saved locally!');
  });

  // Boot
  loadProfile().then(() => {
    loadAiSettings();
    executeSearch();
  });
})();
