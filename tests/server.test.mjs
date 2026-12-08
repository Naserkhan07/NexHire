import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateJob,
  parseResumeTextDeterministic,
  auditJobAuthenticity,
  createServer
} from '../web/server.js';

describe('NexHire Core Engine', () => {
  it('scores technical match and skill gaps accurately', () => {
    const profile = {
      headline: 'Automation & Software Engineer',
      skills: 'TypeScript, Python, React, Workflow Automation, REST APIs',
      achievements: 'Built automated API workflows and dashboards.'
    };
    const job = {
      title: 'Automation Software Engineer',
      description: 'Looking for TypeScript, Python, Docker, and Workflow Automation experience.'
    };
    const result = evaluateJob(job, profile);
    assert.ok(result.score >= 4.0, `Expected strong fit >= 4.0, got ${result.score}`);
    assert.ok(result.matched.includes('TYPESCRIPT'));
    assert.ok(result.matched.includes('PYTHON'));
    assert.ok(result.missing.includes('DOCKER'));
  });

  it('flags non-technical sales listings cleanly', () => {
    const result = evaluateJob(
      { title: 'Outbound Telecaller Sales Representative', description: 'Cold calling and B2B leads.' },
      { skills: 'Python, React' }
    );
    assert.equal(result.score, 0.5);
    assert.equal(result.badge, 'DOMAIN MISMATCH');
  });

  it('detects upfront fee scam patterns', () => {
    const audit = auditJobAuthenticity({
      title: 'Data Entry Work',
      company: 'QuickCash',
      description: 'Pay Rs. 1500 refundable security deposit and message on Telegram group.'
    });
    assert.equal(audit.isSpam, true);
  });

  it('extracts structured fields from plain-text resume', () => {
    const sample = `Jordan Taylor
Full-Stack & Automation Engineer
Austin, TX
jordan.taylor@example.com | +1 555 010 2026
Skills: TypeScript, Python, React, Docker, SQL
• Built automated workflow pipelines with REST APIs.`;
    const parsed = parseResumeTextDeterministic(sample);
    assert.equal(parsed.fullName, 'Jordan Taylor');
    assert.equal(parsed.email, 'jordan.taylor@example.com');
    assert.ok(parsed.skills.toLowerCase().includes('typescript'));
    assert.ok(parsed.achievements.includes('workflow pipelines'));
  });

  it('serves /api/health unlocked with zero paywalls', async () => {
    const srv = createServer();
    after(() => srv.close());
    await new Promise(resolve => srv.listen(0, '127.0.0.1', resolve));
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'NexHire Career Studio');
    assert.equal(body.unlocked, true);
  });
});
