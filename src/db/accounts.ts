import { asc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { employeeAccounts, employees } from './schema.ts';
import { hashPasscode, verifyPasscodeHash } from '../lib/admin-passcode.ts';

export interface PublicEmployeeAccount {
  id: number;
  email: string;
  fullName: string;
  department: string;
  isActive: boolean;
  createdAt: string;
}

export interface DirectoryEmployeeLite {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  department: string;
  jobTitle: string;
  phone: string;
  location: string;
  employmentStatus: string;
  managerName: string;
  startDate: string;
}

export async function findDirectoryEmployeeByEmail(
  email: string,
): Promise<DirectoryEmployeeLite | null> {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select({
      id: employees.id,
      employeeCode: employees.employeeCode,
      fullName: employees.fullName,
      email: employees.email,
      department: employees.department,
      jobTitle: employees.jobTitle,
      phone: employees.phone,
      location: employees.location,
      employmentStatus: employees.employmentStatus,
      managerName: employees.managerName,
      startDate: employees.startDate,
    })
    .from(employees)
    .where(sql`lower(${employees.email}) = ${normalized}`)
    .limit(1);

  return rows[0] ?? null;
}

export async function getEmployeeAccountById(
  id: number,
): Promise<PublicEmployeeAccount | null> {
  const rows = await db
    .select({
      id: employeeAccounts.id,
      email: employeeAccounts.email,
      fullName: employeeAccounts.fullName,
      department: employeeAccounts.department,
      isActive: employeeAccounts.isActive,
      createdAt: employeeAccounts.createdAt,
    })
    .from(employeeAccounts)
    .where(eq(employeeAccounts.id, id))
    .limit(1);
  if (!rows[0]) return null;
  return {
    ...rows[0],
    createdAt: rows[0].createdAt.toISOString(),
  };
}

export async function findEmployeeAccountByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(employeeAccounts)
    .where(sql`lower(${employeeAccounts.email}) = ${normalized}`)
    .limit(1);
  return rows[0] ?? null;
}

export async function registerEmployeeAccount(input: {
  email: string;
  fullName: string;
  department: string;
  password: string;
}): Promise<PublicEmployeeAccount> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const department = input.department.trim() || 'Engineering';
  const passwordHash = hashPasscode(input.password);

  try {
    const [created] = await db
      .insert(employeeAccounts)
      .values({
        email: normalizedEmail,
        fullName,
        department,
        passwordHash,
        isActive: true,
      })
      .returning({
        id: employeeAccounts.id,
        email: employeeAccounts.email,
        fullName: employeeAccounts.fullName,
        department: employeeAccounts.department,
        isActive: employeeAccounts.isActive,
        createdAt: employeeAccounts.createdAt,
      });

    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
    };
  } catch (error: unknown) {
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (errCode === '23505') {
      const dupErr = new Error('An employee account with that email already exists.', {
        cause: error,
      });
      (dupErr as Error & { statusCode?: number }).statusCode = 409;
      throw dupErr;
    }
    console.error('Database employee registration failed:', error);
    throw new Error('Unable to create employee account.', { cause: error });
  }
}

export async function verifyEmployeeCredentials(
  email: string,
  password: string,
): Promise<PublicEmployeeAccount | null> {
  try {
    const account = await findEmployeeAccountByEmail(email);
    if (!account) return null;
    if (!account.isActive) {
      const err = new Error('Your employee account has been disabled by the administrator.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const ok = verifyPasscodeHash(password, account.passwordHash);
    if (!ok) return null;

    return {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      department: account.department,
      isActive: account.isActive,
      createdAt: account.createdAt.toISOString(),
    };
  } catch (error: unknown) {
    if (error instanceof Error && 'statusCode' in error) {
      throw error;
    }
    console.error('Database employee login failed:', error);
    throw new Error('Unable to verify employee credentials.', { cause: error });
  }
}

export async function listEmployeeAccounts(): Promise<PublicEmployeeAccount[]> {
  try {
    const rows = await db
      .select({
        id: employeeAccounts.id,
        email: employeeAccounts.email,
        fullName: employeeAccounts.fullName,
        department: employeeAccounts.department,
        isActive: employeeAccounts.isActive,
        createdAt: employeeAccounts.createdAt,
      })
      .from(employeeAccounts)
      .orderBy(asc(employeeAccounts.fullName));

    return rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database list employee accounts failed:', error);
    throw new Error('Unable to load employee accounts.', { cause: error });
  }
}

export async function listDirectoryEmployeesWithoutAccount(
  adminEmail: string,
): Promise<DirectoryEmployeeLite[]> {
  const normalizedAdmin = adminEmail.trim().toLowerCase();
  const [dirRows, accRows] = await Promise.all([
    db
      .select({
        id: employees.id,
        employeeCode: employees.employeeCode,
        fullName: employees.fullName,
        email: employees.email,
        department: employees.department,
        jobTitle: employees.jobTitle,
        phone: employees.phone,
        location: employees.location,
        employmentStatus: employees.employmentStatus,
        managerName: employees.managerName,
        startDate: employees.startDate,
      })
      .from(employees)
      .orderBy(asc(employees.fullName)),
    db.select({ email: employeeAccounts.email }).from(employeeAccounts),
  ]);

  const existingEmails = new Set(accRows.map((a) => a.email.trim().toLowerCase()));
  return dirRows.filter((e) => {
    const mail = e.email.trim().toLowerCase();
    return mail !== normalizedAdmin && !existingEmails.has(mail);
  });
}

export async function setEmployeeAccountActive(
  id: number,
  isActive: boolean,
): Promise<PublicEmployeeAccount | null> {
  try {
    const [updated] = await db
      .update(employeeAccounts)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(employeeAccounts.id, id))
      .returning({
        id: employeeAccounts.id,
        email: employeeAccounts.email,
        fullName: employeeAccounts.fullName,
        department: employeeAccounts.department,
        isActive: employeeAccounts.isActive,
        createdAt: employeeAccounts.createdAt,
      });

    if (!updated) return null;
    return {
      ...updated,
      createdAt: updated.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Database update employee account status failed:', error);
    throw new Error('Unable to update employee account status.', { cause: error });
  }
}

export async function resetEmployeePasswordById(
  id: number,
  newPassword: string,
): Promise<PublicEmployeeAccount | null> {
  const passwordHash = hashPasscode(newPassword);
  const [updated] = await db
    .update(employeeAccounts)
    .set({ passwordHash, isActive: true, updatedAt: new Date() })
    .where(eq(employeeAccounts.id, id))
    .returning({
      id: employeeAccounts.id,
      email: employeeAccounts.email,
      fullName: employeeAccounts.fullName,
      department: employeeAccounts.department,
      isActive: employeeAccounts.isActive,
      createdAt: employeeAccounts.createdAt,
    });

  if (!updated) return null;
  return {
    ...updated,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteEmployeeAccount(id: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(employeeAccounts)
      .where(eq(employeeAccounts.id, id))
      .returning({ id: employeeAccounts.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database delete employee account failed:', error);
    throw new Error('Unable to delete employee account.', { cause: error });
  }
}
