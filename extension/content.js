// Universal Content Script for NexHire Copilot (LinkedIn, Naukri, Indeed, Web)
(function () {
  'use strict';

  function clean(str) {
    if (!str) return '';
    return str
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/ignore\s+(previous|all)\s+instructions/gi, '[FILTERED]')
      .replace(/system\s+override/gi, '[FILTERED]')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isGarbageTitle(title) {
    if (!title) return true;
    const lower = title.toLowerCase().trim();
    if (lower.length < 3 || lower.length > 100) return true;
    const bad = [
      'notification', 'messaging', 'network', 'search', 'linkedin', 'feed', 'home',
      'skip to', 'manage your', 'job search', 'job alerts', 'promoted', 'explore',
      'results', 'job details', 'about the job', 'search by', 'viewed', 'status',
      'preferences', 'my jobs', 'applied', 'applicant', 'jobs in', 'sales jobs'
    ];
    if (bad.some(b => lower === b || (lower.startsWith('jobs in') && lower.length < 25))) return true;
    if (lower === 'jobs' || lower === 'job') return true;
    if (/^[0-9\s+]+$/.test(lower)) return true;
    return false;
  }

  function extractSingleJob() {
    const url = window.location.href;
    const hostname = window.location.hostname;
    const nonJobHosts = [
      'github.com', 'gitlab.com', 'bitbucket.org', 'youtube.com', 'twitter.com',
      'x.com', 'facebook.com', 'instagram.com', 'reddit.com', 'wikipedia.org',
      'google.com', 'bing.com', 'yahoo.com', 'medium.com', 'stackoverflow.com'
    ];
    if (nonJobHosts.some(h => hostname === h || hostname.endsWith('.' + h))) {
      const p = window.location.pathname.toLowerCase();
      if (!p.includes('/careers') && !p.includes('/jobs') && !p.includes('/job/')) {
        return { isNotJob: true, hostname };
      }
    }

    let title = '';
    let company = '';
    let location = '';
    let description = '';
    let portal = 'Web';

    if (hostname.includes('naukri.com')) {
      portal = 'Naukri';
      const jdHeading = document.querySelector('h1.styles_jd-header-title__rZwM1, h1.title, .top-sec-wrapper h1, h1.jd-header-title');
      if (jdHeading && !isGarbageTitle(clean(jdHeading.innerText))) title = clean(jdHeading.innerText);
      const cEl = document.querySelector('.comp-name, .companyInfo a, .top-sec-wrapper a');
      if (cEl) company = clean(cEl.innerText);
      const lEl = document.querySelector('.locWdth, .location');
      if (lEl) location = clean(lEl.innerText);
    } else if (hostname.includes('linkedin.com')) {
      portal = 'LinkedIn';
      const detail = document.querySelector('.jobs-search__job-details, .job-view-layout, .scaffold-layout__detail, main');
      if (detail) {
        const h = detail.querySelector('.job-details-jobs-unified-top-card__job-title h1, .job-details-jobs-unified-top-card__job-title, h1');
        if (h && !isGarbageTitle(clean(h.innerText))) title = clean(h.innerText);
        const cEl = detail.querySelector('.job-details-jobs-unified-top-card__company-name a, .job-details-jobs-unified-top-card__company-name, a[href*="/company/"]');
        if (cEl) company = clean(cEl.innerText);
        const lEl = detail.querySelector('.job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet');
        if (lEl) location = clean(lEl.innerText);
        const dEl = detail.querySelector('#job-details, .jobs-description__content, article');
        if (dEl) description = clean(dEl.innerText);
      }
    } else {
      portal = hostname.replace('www.', '').split('.')[0];
      portal = portal.charAt(0).toUpperCase() + portal.slice(1);
      const titleEl = document.querySelector('main h1, article h1, h1');
      title = titleEl ? clean(titleEl.innerText || '') : '';
      const compEl = document.querySelector('[class*="company-name"], meta[property="og:site_name"]');
      company = compEl ? clean(compEl.innerText || compEl.content || '') : portal;
      const locEl = document.querySelector('[class*="location"]');
      location = locEl ? clean(locEl.innerText) : 'Unspecified';
      const descEl = document.querySelector('#job-description, .job-description, [class*="description"], main');
      description = descEl ? clean(descEl.innerText) : clean(document.body.innerText.slice(0, 3000));
    }

    return {
      portal,
      url,
      title: clean(title),
      company: clean(company) || 'Direct Employer',
      location: clean(location) || 'Remote / Unspecified',
      description: clean(description),
      timestamp: new Date().toISOString()
    };
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'SCRAPE_CURRENT_PAGE') {
      sendResponse(extractSingleJob());
    }
  });
})();
