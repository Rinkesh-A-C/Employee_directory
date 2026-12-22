import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuditSummary,
  buildLoginDetails,
  buildModificationEmailParams,
  computeEmployeeChanges,
  escapeHtml,
  summarizeUserAgent,
} from './audit';
import {
  createSessionToken,
  verifyEmailMatch,
  verifySessionToken,
} from '../lib/admin-passcode';
import type { Employee } from './directory';

const BASE_EMP: Employee = {
  id: 1,
  employeeCode: 'EMP-1001',
  fullName: 'Elena Rostova',
  email: 'elena@meridian.io',
  phone: '+1 415 555 0100',
  jobTitle: 'Senior Engineer',
  department: 'Engineering',
  location: 'San Francisco, CA',
  employmentStatus: 'Active',
  managerName: 'Executive Team',
  startDate: '2021-01-10',
  avatarUrl: '',
  bio: 'Leads backend systems.',
  skills: 'TypeScript, PostgreSQL',
};

test('escapeHtml neutralizes HTML injection characters', () => {
  const escaped = escapeHtml('<script>alert("x")</script> & \'test\'');
  assert.equal(escaped, '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
});

test('computeEmployeeChanges detects added, updated, deleted fields and summarizes photo changes', () => {
  const added = computeEmployeeChanges(
    null,
    { ...BASE_EMP, avatarUrl: 'data:image/jpeg;base64,/9j/abc' },
    'ADDED',
  );
  assert.ok(added.some((c) => c.field === 'fullName' && c.after === 'Elena Rostova'));
  assert.ok(added.some((c) => c.field === 'avatarUrl' && c.after === 'Photo / selfie attached'));
  assert.equal(added.some((c) => c.after.includes('base64')), false);

  const updated = computeEmployeeChanges(
    BASE_EMP,
    {
      ...BASE_EMP,
      jobTitle: 'Staff Engineer',
      location: 'Seattle, WA',
      avatarUrl: 'data:image/jpeg;base64,/9j/xyz',
    },
    'UPDATED',
  );
  assert.equal(updated.length, 3);
  assert.deepEqual(updated[0], {
    field: 'jobTitle',
    label: 'Job Title',
    before: 'Senior Engineer',
    after: 'Staff Engineer',
  });
  assert.deepEqual(updated[2], {
    field: 'avatarUrl',
    label: 'Profile Photo',
    before: 'No photo',
    after: 'Photo / selfie uploaded',
  });

  const deleted = computeEmployeeChanges(BASE_EMP, null, 'DELETED');
  assert.ok(deleted.some((c) => c.field === 'fullName' && c.after === 'Deleted'));
});

test('buildModificationEmailParams escapes user content in HTML email body', () => {
  const changes = computeEmployeeChanges(
    BASE_EMP,
    { ...BASE_EMP, jobTitle: '<img src=x onerror=alert(1)>' },
    'UPDATED',
  );
  const summary = buildAuditSummary('UPDATED', BASE_EMP.fullName, changes);
  const params = buildModificationEmailParams({
    toEmail: 'akrinkesh@gmail.com',
    action: 'UPDATED',
    employeeName: BASE_EMP.fullName,
    employeeCode: BASE_EMP.employeeCode,
    actorName: 'Priya Nair',
    actorEmail: 'priya@meridian.io',
    actorRole: 'employee',
    summary,
    changes,
    timestamp: new Date('2026-12-20T12:00:00Z'),
  });

  assert.equal(params.to_email, 'akrinkesh@gmail.com');
  assert.equal(params.action, 'UPDATED');
  assert.equal(params.actor_role, 'Employee');
  assert.match(params.changes_html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(params.changes_html, /<img src=x/);
});

test('role-aware session tokens preserve role, reject tampering, and verify email match', () => {
  const now = 1_750_000_000_000;
  const adminToken = createSessionToken(
    { role: 'admin', email: 'akrinkesh@gmail.com', name: 'Administrator' },
    now,
  );
  const verified = verifySessionToken(adminToken, now + 1000);
  assert.ok(verified);
  assert.equal(verified.role, 'admin');
  assert.equal(verified.email, 'akrinkesh@gmail.com');
  assert.equal(verifySessionToken(`${adminToken}x`, now + 1000), null);
  assert.equal(verifySessionToken(adminToken, now + 9 * 60 * 60 * 1000), null);

  assert.equal(verifyEmailMatch('  AKRINKESH@GMAIL.COM ', 'akrinkesh@gmail.com'), true);
  assert.equal(verifyEmailMatch('other@gmail.com', 'akrinkesh@gmail.com'), false);
});

test('summarizeUserAgent and buildLoginDetails produce clean, escaped login alerts', () => {
  assert.equal(
    summarizeUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36'),
    'Chrome on Windows',
  );
  assert.equal(
    summarizeUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Edg/130.0.0.0'),
    'Edge on macOS',
  );
  const details = buildLoginDetails({
    employeeName: '<b>Elena</b>',
    employeeEmail: 'elena@meridian.io',
    employeeCode: 'EMP-1001',
    jobTitle: 'Senior Engineer',
    department: 'Engineering',
    phone: '+1 415 555 0100',
    location: 'San Francisco, CA',
    employmentStatus: 'Active',
    managerName: 'Executive Team',
    startDate: '2021-01-10',
    eventType: 'register',
    authProvider: 'credentials',
    ipAddress: '203.0.113.10',
    userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0',
    timestamp: new Date('2026-12-20T12:00:00Z'),
  });
  assert.ok(
    details.some(
      (d) =>
        d.label === 'Event Type' && d.after === 'First-Time Account Activation / Registration',
    ),
  );
  assert.ok(details.some((d) => d.label === 'Employee ID' && d.after === 'EMP-1001'));
  assert.ok(details.some((d) => d.label === 'Job Title' && d.after === 'Senior Engineer'));
  assert.ok(details.some((d) => d.label === 'Phone Number' && d.after === '+1 415 555 0100'));
  assert.ok(details.some((d) => d.label === 'Location' && d.after === 'San Francisco, CA'));
  assert.ok(details.some((d) => d.label === 'Sign-In Method' && d.after === 'Email & Password'));
  assert.ok(details.some((d) => d.label === 'Device & Browser' && d.after === 'Chrome on Android'));
  assert.ok(details.some((d) => d.label === 'IP Address' && d.after === '203.0.113.10'));

  const params = buildModificationEmailParams({
    toEmail: 'akrinkesh@gmail.com',
    action: 'LOGIN',
    employeeName: '<b>Elena</b>',
    employeeCode: 'EMP-1001',
    actorName: '<b>Elena</b>',
    actorEmail: 'elena@meridian.io',
    actorRole: 'employee',
    summary: buildAuditSummary('LOGIN', 'Elena', details),
    changes: details,
  });
  assert.match(params.subject, /Employee Login/);
  assert.equal(params.actor_label, 'Signed In By');
  assert.equal(params.count_label, 'Details Shared');
  assert.equal(params.section_heading, 'Employee Profile & Login Details');
  assert.match(params.changes_html, />Detail</);
  assert.match(params.changes_html, /&lt;b&gt;Elena&lt;\/b&gt;/);
  assert.doesNotMatch(params.changes_html, /<b>Elena<\/b>/);
});

test('computeEmployeeChanges computes diffs for CHANGE_REQUEST and approval statuses', () => {
  const reqDiff = computeEmployeeChanges(
    BASE_EMP,
    { ...BASE_EMP, phone: '+1 415 555 0999', location: 'Denver, CO' },
    'CHANGE_REQUEST',
  );
  assert.equal(reqDiff.length, 2);
  const summary = buildAuditSummary('CHANGE_REQUEST', BASE_EMP.fullName, reqDiff);
  assert.match(summary, /requested permission to update Phone Number, Location/);
});
