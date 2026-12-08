---
framework_version: 2.0.0
---

# Agent Guidelines: NexHire Career Studio

This workspace manages local job discovery, fit scoring, ATS resumes, cover letters, interview preparation, and application tracking with zero paywalls and zero external database dependencies.

## Workspace Layout
1. **Web Studio & API Engine (`web/`):**
   - Pure Node.js (`>=18`) server in `web/server.js` serving the frontend in `web/public/`.
2. **Candidate Profile (`candidate_profile.json`):**
   - Auto-bootstrapped from `candidate_profile.example.json` on first run and ignored by git so personal details stay strictly local.
3. **Application Tracker (`job_search_tracker.csv`):**
   - Auto-bootstrapped from `job_search_tracker.example.csv` and ignored by git.
4. **Chrome Companion Extension (`extension/`):**
   - Manifest V3 sidepanel packaged automatically to `/nexhire-extension.zip` on server startup.
5. **LaTeX CV Templates & Verification Tools (`cv/`, `tools/`):**
   - Master `moderncv` template and Python verification/ranking helpers.
