import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { auditLogs, notificationSettings } from './schema.ts';
import { DEFAULT_ADMIN_EMAIL, getResolvedAdminEmail } from './admin.ts';
import type {
  AuditAction,
  AuditLogEntry,
  EmailJsPublicConfig,
  FieldChange,
  NotificationSettingsDTO,
} from '../utils/audit.ts';

const NOTIFICATION_SETTINGS_KEY = 'emailjs_admin_alerts';

function getEnvEmailJsDefaults() {
  return {
    serviceId: process.env['EMAILJS_SERVICE_ID']?.trim() || '',
    templateId: process.env['EMAILJS_TEMPLATE_ID']?.trim() || '',
    publicKey: process.env['EMAILJS_PUBLIC_KEY']?.trim() || '',
  };
}

export async function getNotificationSettings(): Promise<NotificationSettingsDTO> {
  const envDefaults = getEnvEmailJsDefaults();
  const fallbackAdminEmail = (await getResolvedAdminEmail()) || DEFAULT_ADMIN_EMAIL;

  try {
    const rows = await db
      .select()
      .from(notificationSettings)
      .where(eq(notificationSettings.settingKey, NOTIFICATION_SETTINGS_KEY))
      .limit(1);

    const row = rows[0];
    const serviceId = row?.emailjsServiceId?.trim() || envDefaults.serviceId;
    const templateId = row?.emailjsTemplateId?.trim() || envDefaults.templateId;
    const publicKey = row?.emailjsPublicKey?.trim() || envDefaults.publicKey;
    const adminEmail = row?.adminEmail?.trim() || fallbackAdminEmail;

    return {
      adminEmail,
      emailjsServiceId: serviceId,
      emailjsTemplateId: templateId,
      emailjsPublicKey: publicKey,
      enabled: row ? row.enabled : true,
      notifyOnAdd: row ? row.notifyOnAdd : true,
      notifyOnUpdate: row ? row.notifyOnUpdate : true,
      notifyOnDelete: row ? row.notifyOnDelete : true,
      notifyOnLogin: row ? row.notifyOnLogin : true,
      notifyOnRequest: row ? row.notifyOnRequest : true,
      configured: Boolean(serviceId && templateId && publicKey && adminEmail),
    };
  } catch (error) {
    console.error('Database notification settings lookup failed:', error);
    return {
      adminEmail: fallbackAdminEmail,
      emailjsServiceId: envDefaults.serviceId,
      emailjsTemplateId: envDefaults.templateId,
      emailjsPublicKey: envDefaults.publicKey,
      enabled: true,
      notifyOnAdd: true,
      notifyOnUpdate: true,
      notifyOnDelete: true,
      notifyOnLogin: true,
      notifyOnRequest: true,
      configured: Boolean(
        envDefaults.serviceId && envDefaults.templateId && envDefaults.publicKey,
      ),
    };
  }
}

export async function getPublicEmailJsConfig(): Promise<EmailJsPublicConfig> {
  const s = await getNotificationSettings();
  return {
    configured: s.configured,
    enabled: s.enabled,
    toEmail: s.adminEmail,
    serviceId: s.emailjsServiceId,
    templateId: s.emailjsTemplateId,
    publicKey: s.emailjsPublicKey,
    notifyOnAdd: s.notifyOnAdd,
    notifyOnUpdate: s.notifyOnUpdate,
    notifyOnDelete: s.notifyOnDelete,
    notifyOnLogin: s.notifyOnLogin,
    notifyOnRequest: s.notifyOnRequest,
  };
}

export async function updateNotificationSettings(input: {
  adminEmail: string;
  emailjsServiceId: string;
  emailjsTemplateId: string;
  emailjsPublicKey: string;
  enabled: boolean;
  notifyOnAdd: boolean;
  notifyOnUpdate: boolean;
  notifyOnDelete: boolean;
  notifyOnLogin: boolean;
  notifyOnRequest: boolean;
}): Promise<NotificationSettingsDTO> {
  const values = {
    settingKey: NOTIFICATION_SETTINGS_KEY,
    adminEmail: input.adminEmail.trim().toLowerCase(),
    emailjsServiceId: input.emailjsServiceId.trim(),
    emailjsTemplateId: input.emailjsTemplateId.trim(),
    emailjsPublicKey: input.emailjsPublicKey.trim(),
    enabled: input.enabled,
    notifyOnAdd: input.notifyOnAdd,
    notifyOnUpdate: input.notifyOnUpdate,
    notifyOnDelete: input.notifyOnDelete,
    notifyOnLogin: input.notifyOnLogin,
    notifyOnRequest: input.notifyOnRequest,
    updatedAt: new Date(),
  };

  await db
    .insert(notificationSettings)
    .values(values)
    .onConflictDoUpdate({
      target: notificationSettings.settingKey,
      set: {
        adminEmail: values.adminEmail,
        emailjsServiceId: values.emailjsServiceId,
        emailjsTemplateId: values.emailjsTemplateId,
        emailjsPublicKey: values.emailjsPublicKey,
        enabled: values.enabled,
        notifyOnAdd: values.notifyOnAdd,
        notifyOnUpdate: values.notifyOnUpdate,
        notifyOnDelete: values.notifyOnDelete,
        notifyOnLogin: values.notifyOnLogin,
        notifyOnRequest: values.notifyOnRequest,
        updatedAt: values.updatedAt,
      },
    });

  return getNotificationSettings();
}

export async function recordAuditLog(input: {
  action: AuditAction;
  actorRole: 'admin' | 'employee';
  actorName: string;
  actorEmail: string;
  targetEmployeeId: number | null;
  targetEmployeeCode: string;
  targetEmployeeName: string;
  summary: string;
  changes: FieldChange[];
}): Promise<AuditLogEntry> {
  const [created] = await db
    .insert(auditLogs)
    .values({
      action: input.action,
      actorRole: input.actorRole,
      actorName: input.actorName,
      actorEmail: input.actorEmail,
      targetEmployeeId: input.targetEmployeeId,
      targetEmployeeCode: input.targetEmployeeCode,
      targetEmployeeName: input.targetEmployeeName,
      summary: input.summary,
      changesJson: JSON.stringify(input.changes),
      emailStatus: 'pending',
      emailError: '',
    })
    .returning();

  return {
    id: created.id,
    action: created.action as AuditAction,
    actorRole: created.actorRole as 'admin' | 'employee',
    actorName: created.actorName,
    actorEmail: created.actorEmail,
    targetEmployeeId: created.targetEmployeeId,
    targetEmployeeCode: created.targetEmployeeCode,
    targetEmployeeName: created.targetEmployeeName,
    summary: created.summary,
    changes: input.changes,
    emailStatus: created.emailStatus as AuditLogEntry['emailStatus'],
    emailError: created.emailError,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function updateAuditLogEmailStatus(
  id: number,
  status: 'sent' | 'skipped' | 'failed',
  error: string,
  requiredActorEmail?: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: auditLogs.id, actorEmail: auditLogs.actorEmail })
    .from(auditLogs)
    .where(eq(auditLogs.id, id))
    .limit(1);
  const existing = rows[0];
  if (!existing) return false;
  if (
    requiredActorEmail &&
    existing.actorEmail.trim().toLowerCase() !== requiredActorEmail.trim().toLowerCase()
  ) {
    return false;
  }

  const updated = await db
    .update(auditLogs)
    .set({
      emailStatus: status,
      emailError: error.slice(0, 400),
    })
    .where(eq(auditLogs.id, id))
    .returning({ id: auditLogs.id });
  return updated.length > 0;
}

export async function listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);

  return rows.map((row) => {
    let parsedChanges: FieldChange[] = [];
    try {
      const parsed = JSON.parse(row.changesJson);
      if (Array.isArray(parsed)) {
        parsedChanges = parsed as FieldChange[];
      }
    } catch {
      parsedChanges = [];
    }
    return {
      id: row.id,
      action: row.action as AuditAction,
      actorRole: row.actorRole as 'admin' | 'employee',
      actorName: row.actorName,
      actorEmail: row.actorEmail,
      targetEmployeeId: row.targetEmployeeId,
      targetEmployeeCode: row.targetEmployeeCode,
      targetEmployeeName: row.targetEmployeeName,
      summary: row.summary,
      changes: parsedChanges,
      emailStatus: row.emailStatus as AuditLogEntry['emailStatus'],
      emailError: row.emailError,
      createdAt: row.createdAt.toISOString(),
    };
  });
}
