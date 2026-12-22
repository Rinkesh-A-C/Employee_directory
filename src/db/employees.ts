import { asc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { employees, users, type EmployeeRecord, type NewEmployeeRecord } from './schema.ts';
import type { EmployeeInput } from '../utils/directory.ts';

export const SEED_EMPLOYEES: Omit<NewEmployeeRecord, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    employeeCode: 'EMP-1001',
    fullName: 'Elena Rostova',
    email: 'elena.rostova@meridian.io',
    phone: '+1 (415) 555-0142',
    jobTitle: 'VP of Engineering',
    department: 'Engineering',
    location: 'San Francisco, CA',
    employmentStatus: 'Active',
    managerName: 'Board / Executive',
    startDate: '2020-04-12',
    avatarUrl: '/src/assets/images/avatar_elena_rostova_1797399353857.jpg',
    bio: 'Leads core platform infrastructure, reliability engineering, and developer velocity initiatives across global hubs.',
    skills: 'Distributed Systems, Go, Cloud Infrastructure, Technical Strategy',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1002',
    fullName: 'Marcus Chen',
    email: 'marcus.chen@meridian.io',
    phone: '+1 (206) 555-0198',
    jobTitle: 'Staff Software Architect',
    department: 'Engineering',
    location: 'Seattle, WA',
    employmentStatus: 'Active',
    managerName: 'Elena Rostova',
    startDate: '2021-08-03',
    avatarUrl: '/src/assets/images/avatar_marcus_chen_1797399355426.jpg',
    bio: 'Architects high-throughput database pipelines, identity services, and internal developer tooling.',
    skills: 'TypeScript, PostgreSQL, Kubernetes, API Design',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1003',
    fullName: 'Priya Nair',
    email: 'priya.nair@meridian.io',
    phone: '+1 (212) 555-0174',
    jobTitle: 'Director of Product Design',
    department: 'Design',
    location: 'New York, NY',
    employmentStatus: 'Active',
    managerName: 'Executive Team',
    startDate: '2020-11-09',
    avatarUrl: '/src/assets/images/avatar_priya_nair_1797399356185.jpg',
    bio: 'Guides product craft, accessibility standards, and the unified multi-brand design system.',
    skills: 'Design Systems, Figma, Accessibility, User Research',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1004',
    fullName: 'David Okafor',
    email: 'david.okafor@meridian.io',
    phone: '+1 (312) 555-0165',
    jobTitle: 'Head of Business Operations',
    department: 'Operations',
    location: 'Chicago, IL',
    employmentStatus: 'Active',
    managerName: 'Executive Team',
    startDate: '2021-02-18',
    avatarUrl: '/src/assets/images/avatar_david_okafor_1797399355916.jpg',
    bio: 'Oversees global workplace operations, vendor governance, and cross-functional quarterly planning.',
    skills: 'Operations Strategy, Procurement, Process Optimization, OKRs',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1005',
    fullName: 'Sophia Lindqvist',
    email: 'sophia.lindqvist@meridian.io',
    phone: '+1 (415) 555-0129',
    jobTitle: 'Senior Product Manager',
    department: 'Product',
    location: 'San Francisco, CA',
    employmentStatus: 'Remote',
    managerName: 'Executive Team',
    startDate: '2022-01-17',
    avatarUrl: '/src/assets/images/avatar_sophia_lindqvist_1797399357563.jpg',
    bio: 'Drives enterprise workflow roadmap, customer discovery interviews, and self-serve onboarding.',
    skills: 'Product Strategy, SQL Analytics, Enterprise SaaS, Roadmapping',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1006',
    fullName: 'Mateo Silva',
    email: 'mateo.silva@meridian.io',
    phone: '+1 (512) 555-0183',
    jobTitle: 'Lead Data Engineer',
    department: 'Engineering',
    location: 'Austin, TX',
    employmentStatus: 'Active',
    managerName: 'Elena Rostova',
    startDate: '2022-05-23',
    avatarUrl: '/src/assets/images/avatar_mateo_silva_1797399358227.jpg',
    bio: 'Builds warehouse modeling pipelines, real-time telemetry ingestion, and reporting schemas.',
    skills: 'Python, SQL, dbt, Apache Kafka',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1007',
    fullName: 'Hannah Al-Mansoor',
    email: 'hannah.almansoor@meridian.io',
    phone: '+1 (212) 555-0131',
    jobTitle: 'People Partner Lead',
    department: 'People',
    location: 'New York, NY',
    employmentStatus: 'Active',
    managerName: 'David Okafor',
    startDate: '2021-09-14',
    avatarUrl: '',
    bio: 'Supports engineering and design leadership on talent retention, compensation benchmarks, and onboarding.',
    skills: 'HRIS, Talent Strategy, Employee Relations, Coaching',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1008',
    fullName: 'Liam Gallagher',
    email: 'liam.gallagher@meridian.io',
    phone: '+1 (617) 555-0154',
    jobTitle: 'Principal Security Engineer',
    department: 'Engineering',
    location: 'Boston, MA',
    employmentStatus: 'Remote',
    managerName: 'Marcus Chen',
    startDate: '2023-01-09',
    avatarUrl: '',
    bio: 'Leads application security reviews, SOC 2 compliance automation, and zero-trust identity architecture.',
    skills: 'AppSec, IAM, Threat Modeling, Terraform',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1009',
    fullName: 'Chloe Moreau',
    email: 'chloe.moreau@meridian.io',
    phone: '+1 (415) 555-0188',
    jobTitle: 'Senior UX Researcher',
    department: 'Design',
    location: 'San Francisco, CA',
    employmentStatus: 'On Leave',
    managerName: 'Priya Nair',
    startDate: '2022-10-03',
    avatarUrl: '',
    bio: 'Conducts longitudinal usability studies and quantitative workflow benchmarking.',
    skills: 'Qualitative Research, Usability Testing, Survey Design',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1010',
    fullName: 'Kenji Takahashi',
    email: 'kenji.takahashi@meridian.io',
    phone: '+1 (206) 555-0117',
    jobTitle: 'Corporate Controller',
    department: 'Finance',
    location: 'Seattle, WA',
    employmentStatus: 'Active',
    managerName: 'Executive Team',
    startDate: '2021-04-26',
    avatarUrl: '',
    bio: 'Manages financial close, audit readiness, SaaS revenue recognition, and departmental budgeting.',
    skills: 'FP&A, GAAP, NetSuite, Financial Modeling',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1011',
    fullName: 'Nadia Kowalski',
    email: 'nadia.kowalski@meridian.io',
    phone: '+1 (312) 555-0192',
    jobTitle: 'Technical Program Manager',
    department: 'Product',
    location: 'Chicago, IL',
    employmentStatus: 'Active',
    managerName: 'Sophia Lindqvist',
    startDate: '2023-06-12',
    avatarUrl: '',
    bio: 'Coordinates cross-team platform migrations, release calendars, and enterprise launch readiness.',
    skills: 'Program Management, Agile Delivery, Risk Mitigation',
    createdByUid: 'system',
  },
  {
    employeeCode: 'EMP-1012',
    fullName: 'Noah Brooks',
    email: 'noah.brooks@meridian.io',
    phone: '+1 (512) 555-0149',
    jobTitle: 'Workplace IT Specialist',
    department: 'Operations',
    location: 'Austin, TX',
    employmentStatus: 'Remote',
    managerName: 'David Okafor',
    startDate: '2024-02-05',
    avatarUrl: '',
    bio: 'Maintains endpoint security, hardware provisioning, and hybrid office audiovisual systems.',
    skills: 'MDM, Okta, Network Administration, Hardware Provisioning',
    createdByUid: 'system',
  },
];

let seedPromise: Promise<void> | null = null;

async function ensureSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(employees);

    const currentCount = countResult[0]?.count ?? 0;
    if (currentCount === 0) {
      await db.insert(employees).values(SEED_EMPLOYEES).onConflictDoNothing();
    }
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: email || 'user@meridian.io',
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email || 'user@meridian.io',
          displayName: displayName ?? null,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function listEmployees(): Promise<EmployeeRecord[]> {
  try {
    await ensureSeeded();
    return await db.select().from(employees).orderBy(asc(employees.fullName));
  } catch (error) {
    console.error('Database employee list failed:', error);
    throw new Error('Unable to load employees from the database.', { cause: error });
  }
}

export async function getEmployeeById(id: number): Promise<EmployeeRecord | null> {
  try {
    const rows = await db
      .select()
      .from(employees)
      .where(eq(employees.id, id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database employee lookup failed:', error);
    throw new Error('Unable to load employee record.', { cause: error });
  }
}

async function generateNextEmployeeCode(): Promise<string> {
  const rows = await db
    .select({ employeeCode: employees.employeeCode })
    .from(employees);

  let maxNum = 1012;
  for (const row of rows) {
    const match = row.employeeCode.match(/(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `EMP-${maxNum + 1}`;
}

export async function createEmployeeRecord(
  input: EmployeeInput,
  uid: string,
): Promise<EmployeeRecord> {
  try {
    await ensureSeeded();
    const code = input.employeeCode?.trim() || (await generateNextEmployeeCode());
    const [created] = await db
      .insert(employees)
      .values({
        employeeCode: code,
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        jobTitle: input.jobTitle.trim(),
        department: input.department.trim(),
        location: input.location.trim(),
        employmentStatus: input.employmentStatus.trim(),
        managerName: (input.managerName ?? '').trim(),
        startDate: input.startDate.trim(),
        avatarUrl: (input.avatarUrl ?? '').trim(),
        bio: (input.bio ?? '').trim(),
        skills: (input.skills ?? '').trim(),
        createdByUid: uid,
      })
      .returning();

    return created;
  } catch (error: unknown) {
    console.error('Database create employee failed:', error);
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (errCode === '23505') {
      const duplicateErr = new Error(
        'An employee with that email address or employee ID already exists.',
        { cause: error },
      );
      (duplicateErr as Error & { statusCode?: number }).statusCode = 409;
      throw duplicateErr;
    }
    throw new Error('Unable to create employee record.', { cause: error });
  }
}

export async function updateEmployeeRecord(
  id: number,
  input: EmployeeInput,
): Promise<EmployeeRecord | null> {
  try {
    const [updated] = await db
      .update(employees)
      .set({
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        jobTitle: input.jobTitle.trim(),
        department: input.department.trim(),
        location: input.location.trim(),
        employmentStatus: input.employmentStatus.trim(),
        managerName: (input.managerName ?? '').trim(),
        startDate: input.startDate.trim(),
        avatarUrl: (input.avatarUrl ?? '').trim(),
        bio: (input.bio ?? '').trim(),
        skills: (input.skills ?? '').trim(),
        updatedAt: new Date(),
      })
      .where(eq(employees.id, id))
      .returning();

    return updated ?? null;
  } catch (error: unknown) {
    console.error('Database update employee failed:', error);
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (errCode === '23505') {
      const duplicateErr = new Error(
        'Another employee already uses that email address.',
        { cause: error },
      );
      (duplicateErr as Error & { statusCode?: number }).statusCode = 409;
      throw duplicateErr;
    }
    throw new Error('Unable to update employee record.', { cause: error });
  }
}

export async function deleteEmployeeRecord(id: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(employees)
      .where(eq(employees.id, id))
      .returning({ id: employees.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database delete employee failed:', error);
    throw new Error('Unable to delete employee record.', { cause: error });
  }
}
