export type EmploymentStatus = 'Active' | 'On Leave' | 'Remote';

export type SortField = 'fullName' | 'department' | 'location' | 'startDate' | 'employeeCode';
export type SortDirection = 'asc' | 'desc';

export interface Employee {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  department: string;
  location: string;
  employmentStatus: string;
  managerName: string;
  startDate: string;
  avatarUrl: string;
  bio: string;
  skills: string;
}

export interface EmployeeInput {
  employeeCode?: string;
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  department: string;
  location: string;
  employmentStatus: string;
  managerName?: string;
  startDate: string;
  avatarUrl?: string;
  bio?: string;
  skills?: string;
}

export interface DirectoryFilterOptions {
  query?: string;
  department?: string;
  status?: string;
  sortBy?: SortField;
  sortDir?: SortDirection;
}

export interface DirectoryStats {
  total: number;
  active: number;
  remote: number;
  onLeave: number;
  departmentsCount: number;
  locationsCount: number;
  departmentBreakdown: Array<{ name: string; count: number }>;
  locationBreakdown: Array<{ name: string; count: number }>;
}

export const DEPARTMENTS = [
  'Engineering',
  'Product',
  'Design',
  'Operations',
  'People',
  'Finance',
] as const;

export const EMPLOYMENT_STATUSES: EmploymentStatus[] = ['Active', 'Remote', 'On Leave'];

export function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function filterAndSortEmployees(
  employees: Employee[],
  options: DirectoryFilterOptions,
): Employee[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const department = (options.department ?? 'All').trim();
  const status = (options.status ?? 'All').trim();
  const sortBy: SortField = options.sortBy ?? 'fullName';
  const sortDir: SortDirection = options.sortDir ?? 'asc';

  const filtered = employees.filter((emp) => {
    if (department && department !== 'All' && emp.department !== department) {
      return false;
    }
    if (status && status !== 'All' && emp.employmentStatus !== status) {
      return false;
    }
    if (!q) return true;

    const haystack = [
      emp.fullName,
      emp.employeeCode,
      emp.email,
      emp.phone,
      emp.jobTitle,
      emp.department,
      emp.location,
      emp.skills,
      emp.employmentStatus,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });

  const multiplier = sortDir === 'desc' ? -1 : 1;

  return [...filtered].sort((a, b) => {
    const valA = (a[sortBy] ?? '').toString().toLowerCase();
    const valB = (b[sortBy] ?? '').toString().toLowerCase();
    if (valA < valB) return -1 * multiplier;
    if (valA > valB) return 1 * multiplier;
    return a.id - b.id;
  });
}

export function computeDirectoryStats(employees: Employee[]): DirectoryStats {
  const deptMap = new Map<string, number>();
  const locMap = new Map<string, number>();
  let active = 0;
  let remote = 0;
  let onLeave = 0;

  for (const emp of employees) {
    if (emp.employmentStatus === 'Active') active += 1;
    else if (emp.employmentStatus === 'Remote') remote += 1;
    else if (emp.employmentStatus === 'On Leave') onLeave += 1;

    if (emp.department) {
      deptMap.set(emp.department, (deptMap.get(emp.department) ?? 0) + 1);
    }
    if (emp.location) {
      locMap.set(emp.location, (locMap.get(emp.location) ?? 0) + 1);
    }
  }

  const departmentBreakdown = Array.from(deptMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const locationBreakdown = Array.from(locMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    total: employees.length,
    active,
    remote,
    onLeave,
    departmentsCount: deptMap.size,
    locationsCount: locMap.size,
    departmentBreakdown,
    locationBreakdown,
  };
}

export function isSafeAvatarUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 700_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateEmployeeInput(
  input: Partial<EmployeeInput>,
): Record<string, string> {
  const errors: Record<string, string> = {};

  const fullName = (input.fullName ?? '').trim();
  const email = (input.email ?? '').trim();
  const phone = (input.phone ?? '').trim();
  const jobTitle = (input.jobTitle ?? '').trim();
  const department = (input.department ?? '').trim();
  const location = (input.location ?? '').trim();
  const startDate = (input.startDate ?? '').trim();
  const employmentStatus = (input.employmentStatus ?? '').trim();
  const avatarUrl = (input.avatarUrl ?? '').trim();

  if (fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid corporate email address.';
  }
  if (phone.length < 7) {
    errors.phone = 'Enter a valid phone number.';
  }
  if (jobTitle.length < 2) {
    errors.jobTitle = 'Job title is required.';
  }
  if (!department) {
    errors.department = 'Select a department.';
  }
  if (location.length < 2) {
    errors.location = 'Office or remote location is required.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    errors.startDate = 'Start date must be in YYYY-MM-DD format.';
  }
  if (!['Active', 'Remote', 'On Leave'].includes(employmentStatus)) {
    errors.employmentStatus = 'Select a valid employment status.';
  }
  if (avatarUrl && !isSafeAvatarUrl(avatarUrl)) {
    errors.avatarUrl = 'Profile photo must be a valid JPEG, PNG, or WebP image under 500 KB.';
  }

  return errors;
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatEmployeesCsv(employees: Employee[]): string {
  const headers = [
    'Employee ID',
    'Full Name',
    'Job Title',
    'Department',
    'Status',
    'Location',
    'Email',
    'Phone',
    'Manager',
    'Start Date',
    'Skills',
  ];

  const rows = employees.map((emp) =>
    [
      emp.employeeCode,
      emp.fullName,
      emp.jobTitle,
      emp.department,
      emp.employmentStatus,
      emp.location,
      emp.email,
      emp.phone,
      emp.managerName,
      emp.startDate,
      emp.skills,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [headers.join(','), ...rows].join('\n');
}
