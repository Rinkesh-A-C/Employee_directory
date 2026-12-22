import { desc, eq, sql, and } from 'drizzle-orm';
import { db } from './index.ts';
import { changeRequests, type ChangeRequestRecord } from './schema.ts';
import type { ChangeRequestDTO, FieldChange } from '../utils/audit.ts';
import type { EmployeeInput } from '../utils/directory.ts';

function toDto(row: ChangeRequestRecord): ChangeRequestDTO {
  let proposed = {} as EmployeeInput;
  let changes: FieldChange[] = [];
  try {
    proposed = JSON.parse(row.proposedJson) as EmployeeInput;
  } catch {
    proposed = {} as EmployeeInput;
  }
  try {
    const parsed = JSON.parse(row.changesJson);
    if (Array.isArray(parsed)) changes = parsed as FieldChange[];
  } catch {
    changes = [];
  }

  return {
    id: row.id,
    employeeId: row.employeeId,
    employeeCode: row.employeeCode,
    employeeName: row.employeeName,
    employeeEmail: row.employeeEmail,
    requestedByEmail: row.requestedByEmail,
    requestedByName: row.requestedByName,
    reason: row.reason,
    proposed,
    changes,
    status: row.status as ChangeRequestDTO['status'],
    adminNote: row.adminNote,
    reviewedByEmail: row.reviewedByEmail,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createChangeRequest(input: {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  employeeEmail: string;
  requestedByEmail: string;
  requestedByName: string;
  reason: string;
  proposed: EmployeeInput;
  changes: FieldChange[];
}): Promise<ChangeRequestDTO> {
  const [created] = await db
    .insert(changeRequests)
    .values({
      employeeId: input.employeeId,
      employeeCode: input.employeeCode,
      employeeName: input.employeeName,
      employeeEmail: input.employeeEmail.trim().toLowerCase(),
      requestedByEmail: input.requestedByEmail.trim().toLowerCase(),
      requestedByName: input.requestedByName.trim(),
      reason: input.reason.trim().slice(0, 500),
      proposedJson: JSON.stringify(input.proposed),
      changesJson: JSON.stringify(input.changes),
      status: 'pending',
    })
    .returning();

  return toDto(created);
}

export async function listAllChangeRequests(limit = 100): Promise<ChangeRequestDTO[]> {
  const rows = await db
    .select()
    .from(changeRequests)
    .orderBy(desc(changeRequests.createdAt))
    .limit(limit);

  // Show pending requests first, newest first within each group
  const dtos = rows.map(toDto);
  return dtos.sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (a.status !== 'pending' && b.status === 'pending') return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function listChangeRequestsByEmail(email: string, limit = 50): Promise<ChangeRequestDTO[]> {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(changeRequests)
    .where(sql`lower(${changeRequests.requestedByEmail}) = ${normalized}`)
    .orderBy(desc(changeRequests.createdAt))
    .limit(limit);

  return rows.map(toDto);
}

export async function getChangeRequestById(id: number): Promise<ChangeRequestDTO | null> {
  const rows = await db
    .select()
    .from(changeRequests)
    .where(eq(changeRequests.id, id))
    .limit(1);
  return rows[0] ? toDto(rows[0]) : null;
}

export async function markChangeRequestReviewed(
  id: number,
  status: 'approved' | 'rejected',
  reviewedByEmail: string,
  adminNote: string,
): Promise<ChangeRequestDTO | null> {
  const [updated] = await db
    .update(changeRequests)
    .set({
      status,
      adminNote: adminNote.trim().slice(0, 500),
      reviewedByEmail: reviewedByEmail.trim().toLowerCase(),
      reviewedAt: new Date(),
    })
    .where(and(eq(changeRequests.id, id), eq(changeRequests.status, 'pending')))
    .returning();

  return updated ? toDto(updated) : null;
}
