import emailjs from '@emailjs/browser';
import {
  buildAuditSummary,
  buildModificationEmailParams,
  type AuditAction,
  type EmailJsPublicConfig,
  type FieldChange,
} from './audit';

export interface EmailSendResult {
  status: 'sent' | 'skipped' | 'failed';
  error: string;
}

export async function sendModificationEmailViaEmailJs(
  config: EmailJsPublicConfig | null,
  input: {
    action: AuditAction;
    employeeName: string;
    employeeCode: string;
    actorName: string;
    actorEmail: string;
    actorRole: 'admin' | 'employee';
    summary: string;
    changes: FieldChange[];
  },
): Promise<EmailSendResult> {
  if (
    !config ||
    !config.enabled ||
    !config.configured ||
    !config.serviceId ||
    !config.templateId ||
    !config.publicKey ||
    !config.toEmail
  ) {
    return { status: 'skipped', error: 'EmailJS is not configured yet.' };
  }

  if (input.action === 'ADDED' && !config.notifyOnAdd) {
    return { status: 'skipped', error: 'Alerts for added employees are paused.' };
  }
  if (input.action === 'UPDATED' && !config.notifyOnUpdate) {
    return { status: 'skipped', error: 'Alerts for updated employees are paused.' };
  }
  if (input.action === 'DELETED' && !config.notifyOnDelete) {
    return { status: 'skipped', error: 'Alerts for deleted employees are paused.' };
  }
  if (input.action === 'LOGIN' && !config.notifyOnLogin) {
    return { status: 'skipped', error: 'Alerts for employee logins are paused.' };
  }
  if (
    (input.action === 'CHANGE_REQUEST' ||
      input.action === 'REQUEST_APPROVED' ||
      input.action === 'REQUEST_REJECTED') &&
    !config.notifyOnRequest
  ) {
    return { status: 'skipped', error: 'Alerts for profile change requests are paused.' };
  }

  const templateParams = buildModificationEmailParams({
    toEmail: config.toEmail,
    action: input.action,
    employeeName: input.employeeName,
    employeeCode: input.employeeCode,
    actorName: input.actorName,
    actorEmail: input.actorEmail,
    actorRole: input.actorRole,
    summary: input.summary,
    changes: input.changes,
  });

  try {
    await emailjs.send(config.serviceId, config.templateId, templateParams, {
      publicKey: config.publicKey,
    });
    return { status: 'sent', error: '' };
  } catch (err: unknown) {
    const message =
      typeof err === 'object' && err !== null && 'text' in err
        ? String((err as { text?: unknown }).text)
        : err instanceof Error
          ? err.message
          : 'EmailJS failed to send notification.';
    return { status: 'failed', error: message };
  }
}

export async function sendTestEmailViaEmailJs(input: {
  serviceId: string;
  templateId: string;
  publicKey: string;
  toEmail: string;
  adminName: string;
}): Promise<EmailSendResult> {
  const sampleChanges: FieldChange[] = [
    { field: 'jobTitle', label: 'Job Title', before: 'Software Engineer', after: 'Senior Software Engineer' },
    { field: 'location', label: 'Location', before: 'Austin, TX', after: 'San Francisco, CA' },
  ];
  const templateParams = buildModificationEmailParams({
    toEmail: input.toEmail,
    action: 'UPDATED',
    employeeName: 'Sample Employee (Test Alert)',
    employeeCode: 'EMP-TEST',
    actorName: input.adminName || 'Directory Admin',
    actorEmail: input.toEmail,
    actorRole: 'admin',
    summary: buildAuditSummary('UPDATED', 'Sample Employee', sampleChanges),
    changes: sampleChanges,
  });

  try {
    await emailjs.send(input.serviceId, input.templateId, templateParams, {
      publicKey: input.publicKey,
    });
    return { status: 'sent', error: '' };
  } catch (err: unknown) {
    const message =
      typeof err === 'object' && err !== null && 'text' in err
        ? String((err as { text?: unknown }).text)
        : err instanceof Error
          ? err.message
          : 'EmailJS test send failed.';
    return { status: 'failed', error: message };
  }
}
