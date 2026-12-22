import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDirectoryStats,
  filterAndSortEmployees,
  formatEmployeesCsv,
  getInitials,
  isSafeAvatarUrl,
  validateEmployeeInput,
  type Employee,
} from './directory';

const SAMPLE_EMPLOYEES: Employee[] = [
  {
    id: 1,
    employeeCode: 'EMP-1001',
    fullName: 'Elena Rostova',
    email: 'elena.rostova@meridian.io',
    phone: '+1 (415) 555-0142',
    jobTitle: 'VP of Engineering',
    department: 'Engineering',
    location: 'San Francisco, CA',
    employmentStatus: 'Active',
    managerName: 'Board / Executive',
    startDate: '2021-03-15',
    avatarUrl: '',
    bio: 'Leads platform reliability and core architecture.',
    skills: 'Distributed Systems, Go, Cloud Architecture',
  },
  {
    id: 2,
    employeeCode: 'EMP-1002',
    fullName: 'Marcus Chen',
    email: 'marcus.chen@meridian.io',
    phone: '+1 (206) 555-0198',
    jobTitle: 'Staff Software Architect',
    department: 'Engineering',
    location: 'Seattle, WA',
    employmentStatus: 'Remote',
    managerName: 'Elena Rostova',
    startDate: '2022-06-01',
    avatarUrl: '',
    bio: 'Designs event-driven microservices.',
    skills: 'TypeScript, PostgreSQL, Kubernetes',
  },
  {
    id: 3,
    employeeCode: 'EMP-1003',
    fullName: 'Priya Nair',
    email: 'priya.nair@meridian.io',
    phone: '+1 (212) 555-0174',
    jobTitle: 'Director of Product Design',
    department: 'Design',
    location: 'New York, NY',
    employmentStatus: 'On Leave',
    managerName: 'Executive Team',
    startDate: '2020-11-09',
    avatarUrl: '',
    bio: 'Oversees design systems and user research.',
    skills: 'Design Systems, Figma, Accessibility',
  },
];

test('getInitials extracts first and last initials accurately', () => {
  assert.equal(getInitials('Elena Rostova'), 'ER');
  assert.equal(getInitials('Cher'), 'CH');
  assert.equal(getInitials('  Marcus   Lee Chen  '), 'MC');
  assert.equal(getInitials(''), 'EM');
});

test('filterAndSortEmployees filters by search query across fields', () => {
  const byName = filterAndSortEmployees(SAMPLE_EMPLOYEES, { query: 'marcus' });
  assert.equal(byName.length, 1);
  assert.equal(byName[0].employeeCode, 'EMP-1002');

  const bySkill = filterAndSortEmployees(SAMPLE_EMPLOYEES, { query: 'PostgreSQL' });
  assert.equal(bySkill.length, 1);
  assert.equal(bySkill[0].fullName, 'Marcus Chen');

  const byCode = filterAndSortEmployees(SAMPLE_EMPLOYEES, { query: 'EMP-1003' });
  assert.equal(byCode.length, 1);
  assert.equal(byCode[0].department, 'Design');

  const byElena = filterAndSortEmployees(SAMPLE_EMPLOYEES, { query: 'Elena' });
  assert.equal(byElena.length, 1);
  assert.equal(byElena[0].fullName, 'Elena Rostova');
});

test('filterAndSortEmployees filters by department and status and sorts descending', () => {
  const engineering = filterAndSortEmployees(SAMPLE_EMPLOYEES, {
    department: 'Engineering',
    sortBy: 'fullName',
    sortDir: 'desc',
  });
  assert.equal(engineering.length, 2);
  assert.equal(engineering[0].fullName, 'Marcus Chen');
  assert.equal(engineering[1].fullName, 'Elena Rostova');

  const onLeave = filterAndSortEmployees(SAMPLE_EMPLOYEES, { status: 'On Leave' });
  assert.equal(onLeave.length, 1);
  assert.equal(onLeave[0].fullName, 'Priya Nair');
});

test('computeDirectoryStats calculates counts and breakdowns', () => {
  const stats = computeDirectoryStats(SAMPLE_EMPLOYEES);
  assert.equal(stats.total, 3);
  assert.equal(stats.active, 1);
  assert.equal(stats.remote, 1);
  assert.equal(stats.onLeave, 1);
  assert.equal(stats.departmentsCount, 2);
  assert.equal(stats.locationsCount, 3);
  assert.deepEqual(stats.departmentBreakdown[0], { name: 'Engineering', count: 2 });
});

test('validateEmployeeInput catches missing or malformed fields without fallback substitution', () => {
  const invalid = validateEmployeeInput({
    fullName: 'A',
    email: 'not-an-email',
    phone: '123',
    jobTitle: '',
    department: '',
    location: '',
    startDate: '15-03-2021',
    employmentStatus: 'Unknown',
    avatarUrl: 'javascript:alert(1)',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.email);
  assert.ok(invalid.phone);
  assert.ok(invalid.jobTitle);
  assert.ok(invalid.department);
  assert.ok(invalid.location);
  assert.ok(invalid.startDate);
  assert.ok(invalid.employmentStatus);
  assert.ok(invalid.avatarUrl);

  const valid = validateEmployeeInput({
    fullName: 'Jordan Vance',
    email: 'jordan.vance@meridian.io',
    phone: '+1 415 555 0100',
    jobTitle: 'Product Analyst',
    department: 'Product',
    location: 'Austin, TX',
    startDate: '2024-02-01',
    employmentStatus: 'Active',
    avatarUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
  });
  assert.deepEqual(valid, {});
});

test('isSafeAvatarUrl allows safe selfie data URLs and blocks unsafe schemes', () => {
  assert.equal(isSafeAvatarUrl(''), true);
  assert.equal(isSafeAvatarUrl('/src/assets/images/avatar_elena.jpg'), true);
  assert.equal(isSafeAvatarUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(isSafeAvatarUrl('https://example.com/photo.jpg'), true);
  assert.equal(isSafeAvatarUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAvatarUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeAvatarUrl('http://insecure.example.com/a.jpg'), false);
});

test('formatEmployeesCsv properly escapes commas and quotes', () => {
  const csv = formatEmployeesCsv(SAMPLE_EMPLOYEES);
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[1], /"San Francisco, CA"/);
});
