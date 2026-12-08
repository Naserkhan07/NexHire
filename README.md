# NexHire

<div align="center">

![NexHire Logo](assets/logo.svg)

> **Smart Job Hunter, Multi-Portal Radar & ATS Resume Studio.**  
> *100% open-source, unlocked, and local-first — zero paywalls, zero external database dependencies.*

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)
[![AI](https://img.shields.io/badge/AI-Gemini%20%7C%20Ollama%20%7C%20Offline-8b5cf6.svg)](#-ai-provider-options)
[![Chrome Extension](https://img.shields.io/badge/Chrome_Extension-Manifest_v3-38bdf8.svg)](#-chrome-extension)

</div>

---

## What is NexHire?

**NexHire** is a self-hosted, zero-dependency Node.js career suite and Chrome companion extension for discovering, scoring, tailoring, and tracking job applications completely on your own machine.

### Key Features (100% Unlocked)
- **Multi-Theme Glassmorphic UI:** Switch instantaneously between **Aurora Noir**, **Cyber Emerald**, **Executive Amber**, and **Studio Light** themes.
- **Unlimited Multi-Portal Job Radar:** Concurrently searches **LinkedIn**, **FreeHire ATS**, **Remotive**, **Arbeitnow**, and **Internshala** with no scan limits or preview caps (supports up to 100 results per run).
- **Smart Auto-Hunt from Profile:** Generates search queries automatically from your Profile Vault headline and top skills, deduplicates listings, and ranks them by fit score.
- **4-Dimensional Fit & Scam Auditor:** Scores jobs across Technical Competence, Experience, Behavioral Alignment, and Domain Trajectory while filtering fee/Telegram/WhatsApp scam triggers.
- **ATS Resume Studio + Multi-Format Export:** Single-column ATS preview with **Print PDF**, **LaTeX (`.tex`)** `moderncv` export, **Markdown (`.md`)** export, and tailored cover letters.
- **Quick Resume Importer:** Paste raw text from any PDF/DOCX resume into Profile Vault to auto-extract contact details, headline, skills, and bullet highlights.
- **Flexible AI Engine (Gemini + Local Ollama + Built-in Templates):** Configure a Google Gemini key or local [Ollama](https://ollama.com/) model directly inside the Web Studio UI (stored locally in `data/settings.json`), or run completely offline with built-in templates.
- **Dynamic Upskill Hub:** Aggregates missing skills across the real jobs you scan and generates a prioritized 4-week learning roadmap.
- **Full Pipeline Tracker:** Stage filtering (`Applied`, `Interview`, `Offer`, `Rejected`), inline editable notes, delete controls, follow-up/thank-you email drafters, and CSV export (`job_search_tracker.csv`).
- **Chrome Companion Extension (Manifest V3):** Packaged automatically at `/nexhire-extension.zip` to score postings in your active browser tab and sync with your local server.

---

## Architecture

```mermaid
flowchart LR
    UI["Web Studio (HTML / CSS / JS)"] <--> API["Node.js Server (web/server.js)"]
    EXT["Chrome Extension (Manifest V3)"] <--> API
    API --> Portals["Live Portals (LinkedIn / FreeHire / Remotive / Arbeitnow / Internshala)"]
    API --> AI["AI Pool (Gemini / Local Ollama / Built-in Templates)"]
    API --> Local["Local Files (candidate_profile.json / job_search_tracker.csv / settings.json)"]
```

---

## Quick Start

### Prerequisites
- **Node.js** `v18.0.0` or higher (zero `npm install` packages required!)

### 1. Clone & Start
```bash
git clone https://github.com/Naserkhan07/NexHire.git
cd NexHire
npm start
```
On first boot, NexHire automatically initializes local `candidate_profile.json` and `job_search_tracker.csv` from the safe `.example` templates (both personal files are `.gitignore`d so your private data never gets pushed to git).

Open **http://localhost:3000** in your browser.

### 2. Run Tests
```bash
npm test
```

---

## AI Provider Options

Click **AI Settings** in the top-right navbar (or configure `.env` from `.env.example`):
- **Auto (Default):** Uses Google Gemini if an API key is set, otherwise checks local Ollama, otherwise uses the built-in template engine.
- **Google Gemini:** Add a key from Google AI Studio inside the **AI Settings** modal or via `GEMINI_API_KEY`.
- **Local Ollama:** Run local models completely privately (`http://localhost:11434`, e.g., `llama3.2` or `qwen2.5`).

---

## Chrome Extension

1. Start the server (`npm start`) and click **Extension** in the top-right header (or download `http://localhost:3000/nexhire-extension.zip`).
2. Unzip the archive, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

---

## Privacy

- `candidate_profile.json`, `job_search_tracker.csv`, `data/settings.json`, and `.env` are listed in `.gitignore`.
- No external telemetry, no license locks, and no cloud storage of your resume.

---

## License & Attribution

Distributed under the **MIT License** — see [`LICENSE`](LICENSE).  
Built and extended from MIT-licensed open-source career assistant tooling (Copyright (c) 2026 Mads Lorentzen and contributors), customized and expanded into **NexHire**.
