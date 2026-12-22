import type { Employee, EmployeeInput } from './directory';

export type AuditAction =
  | 'ADDED'
  | 'UPDATED'
  | 'DELETED'
  | 'LOGIN'
  | 'CHANGE_REQUEST'
  | 'REQUEST_APPROVED'
  | 'REQUEST_REJECTED';

export interface FieldChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface AuditLogEntry {
  id: number;
  action: AuditAction;
  actorRole: 'admin' | 'employee';
  actorName: string;
  actorEmail: string;
  targetEmployeeId: number | null;
  targetEmployeeCode: string;
  targetEmployeeName: string;
  summary: string;
  changes: FieldChange[];
  emailStatus: 'sent' | 'skipped' | 'failed' | 'pending';
  emailError: string;
  createdAt: string;
}

export interface ChangeRequestDTO {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  employeeEmail: string;
  requestedByEmail: string;
  requestedByName: string;
  reason: string;
  proposed: EmployeeInput;
  changes: FieldChange[];
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedByEmail: string;
  reviewedAt: string | null;
  createdAt: string;
}

export interface NotificationSettingsDTO {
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
  configured: boolean;
}

export interface EmailJsPublicConfig {
  configured: boolean;
  enabled: boolean;
  toEmail: string;
  serviceId: string;
  templateId: string;
  publicKey: string;
  notifyOnAdd: boolean;
  notifyOnUpdate: boolean;
  notifyOnDelete: boolean;
  notifyOnLogin: boolean;
  notifyOnRequest: boolean;
}

const TRACKED_FIELDS: Array<{ key: keyof Employee; label: string }> = [
  { key: 'fullName', label: 'Full Name' },
  { key: 'email', label: 'Corporate Email' },
  { key: 'phone', label: 'Phone Number' },
  { key: 'jobTitle', label: 'Job Title' },
  { key: 'department', label: 'Department' },
  { key: 'location', label: 'Location' },
  { key: 'employmentStatus', label: 'Employment Status' },
  { key: 'managerName', label: 'Reporting Manager' },
  { key: 'startDate', label: 'Start Date' },
  { key: 'skills', label: 'Skills' },
  { key: 'bio', label: 'Role Summary' },
  { key: 'avatarUrl', label: 'Profile Photo' },
];

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function summarizePhotoChange(beforeUrl: string, afterUrl: string): { before: string; after: string } | null {
  const b = beforeUrl.trim();
  const a = afterUrl.trim();
  if (b === a) return null;
  if (!b && a) return { before: 'No photo', after: 'Photo / selfie uploaded' };
  if (b && !a) return { before: 'Has photo', after: 'Photo removed' };
  return { before: 'Previous photo', after: 'New photo / selfie uploaded' };
}

export function computeEmployeeChanges(
  before: Employee | null,
  after: Employee | null,
  action: AuditAction,
): FieldChange[] {
  const changes: FieldChange[] = [];

  if (action === 'ADDED' && after) {
    for (const { key, label } of TRACKED_FIELDS) {
      if (key === 'avatarUrl') {
        if (after.avatarUrl?.trim()) {
          changes.push({ field: key, label, before: '—', after: 'Photo / selfie attached' });
        }
        continue;
      }
      const val = String(after[key] ?? '').trim();
      if (val) {
        changes.push({ field: key, label, before: '—', after: val });
      }
    }
    return changes;
  }

  if (action === 'DELETED' && before) {
    for (const { key, label } of TRACKED_FIELDS) {
      if (key === 'avatarUrl') {
        if (before.avatarUrl?.trim()) {
          changes.push({ field: key, label, before: 'Had photo', after: 'Removed' });
        }
        continue;
      }
      const val = String(before[key] ?? '').trim();
      if (val) {
        changes.push({ field: key, label, before: val, after: 'Deleted' });
      }
    }
    return changes;
  }

  if (
    (action === 'UPDATED' ||
      action === 'CHANGE_REQUEST' ||
      action === 'REQUEST_APPROVED' ||
      action === 'REQUEST_REJECTED') &&
    before &&
    after
  ) {
    for (const { key, label } of TRACKED_FIELDS) {
      if (key === 'avatarUrl') {
        const photoDiff = summarizePhotoChange(before.avatarUrl ?? '', after.avatarUrl ?? '');
        if (photoDiff) {
          changes.push({ field: key, label, before: photoDiff.before, after: photoDiff.after });
        }
        continue;
      }
      const bVal = String(before[key] ?? '').trim();
      const aVal = String(after[key] ?? '').trim();
      if (bVal !== aVal) {
        changes.push({
          field: key,
          label,
          before: bVal || '(empty)',
          after: aVal || '(empty)',
        });
      }
    }
  }

  return changes;
}

export function summarizeUserAgent(userAgent?: string): string {
  const ua = (userAgent ?? '').trim();
  if (!ua) return 'Unknown device';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Unknown OS';
  if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} on ${os}`;
}

export function buildLoginDetails(input: {
  employeeName: string;
  employeeEmail: string;
  employeeCode?: string;
  jobTitle?: string;
  department?: string;
  phone?: string;
  location?: string;
  employmentStatus?: string;
  managerName?: string;
  startDate?: string;
  eventType?: 'login' | 'register';
  authProvider: 'credentials' | 'google';
  ipAddress?: string;
  userAgent?: string;
  timestamp?: Date;
}): FieldChange[] {
  const loginTime = (input.timestamp ?? new Date()).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const details: FieldChange[] = [
    {
      field: 'eventType',
      label: 'Event Type',
      before: '—',
      after:
        input.eventType === 'register'
          ? 'First-Time Account Activation / Registration'
          : 'Employee Sign-In',
    },
    { field: 'employeeName', label: 'Employee Name', before: '—', after: input.employeeName },
    { field: 'employeeEmail', label: 'Employee Email', before: '—', after: input.employeeEmail },
  ];
  if (input.employeeCode?.trim()) {
    details.push({
      field: 'employeeCode',
      label: 'Employee ID',
      before: '—',
      after: input.employeeCode.trim(),
    });
  }
  if (input.jobTitle?.trim()) {
    details.push({
      field: 'jobTitle',
      label: 'Job Title',
      before: '—',
      after: input.jobTitle.trim(),
    });
  }
  if (input.department?.trim()) {
    details.push({
      field: 'department',
      label: 'Department',
      before: '—',
      after: input.department.trim(),
    });
  }
  if (input.phone?.trim()) {
    details.push({ field: 'phone', label: 'Phone Number', before: '—', after: input.phone.trim() });
  }
  if (input.location?.trim()) {
    details.push({
      field: 'location',
      label: 'Location',
      before: '—',
      after: input.location.trim(),
    });
  }
  if (input.employmentStatus?.trim()) {
    details.push({
      field: 'employmentStatus',
      label: 'Employment Status',
      before: '—',
      after: input.employmentStatus.trim(),
    });
  }
  if (input.managerName?.trim()) {
    details.push({
      field: 'managerName',
      label: 'Reporting Manager',
      before: '—',
      after: input.managerName.trim(),
    });
  }
  if (input.startDate?.trim()) {
    details.push({
      field: 'startDate',
      label: 'Start Date',
      before: '—',
      after: input.startDate.trim(),
    });
  }
  details.push({
    field: 'method',
    label: 'Sign-In Method',
    before: '—',
    after: input.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password',
  });
  details.push({
    field: 'loginTime',
    label: 'Login Time',
    before: '—',
    after: loginTime,
  });
  details.push({
    field: 'device',
    label: 'Device & Browser',
    before: '—',
    after: summarizeUserAgent(input.userAgent),
  });
  if (input.ipAddress?.trim()) {
    details.push({
      field: 'ipAddress',
      label: 'IP Address',
      before: '—',
      after: input.ipAddress.trim().slice(0, 64),
    });
  }
  return details;
}

export function buildAuditSummary(
  action: AuditAction,
  employeeName: string,
  changes: FieldChange[],
): string {
  if (action === 'ADDED') {
    return `Added new employee profile for ${employeeName}.`;
  }
  if (action === 'DELETED') {
    return `Removed employee profile for ${employeeName}.`;
  }
  if (action === 'LOGIN') {
    const isReg = changes.some((c) => c.field === 'eventType' && c.after.includes('Activation'));
    return isReg
      ? `${employeeName} activated an employee login account and signed in to Meridian Employee Directory.`
      : `${employeeName} signed in to Meridian Employee Directory.`;
  }
  if (action === 'CHANGE_REQUEST') {
    if (changes.length === 0) {
      return `${employeeName} submitted a profile edit request for admin approval.`;
    }
    const preview = changes
      .slice(0, 3)
      .map((c) => c.label)
      .join(', ');
    const more = changes.length > 3 ? ` +${changes.length - 3} more` : '';
    return `${employeeName} requested permission to update ${preview}${more}.`;
  }
  if (action === 'REQUEST_APPROVED') {
    return `Approved and applied profile changes requested by ${employeeName}.`;
  }
  if (action === 'REQUEST_REJECTED') {
    return `Declined profile change request submitted by ${employeeName}.`;
  }
  if (changes.length === 0) {
    return `Saved profile for ${employeeName} (no field changes detected).`;
  }
  if (changes.length === 1) {
    return `Updated ${changes[0].label} for ${employeeName}.`;
  }
  const preview = changes
    .slice(0, 3)
    .map((c) => c.label)
    .join(', ');
  const more = changes.length > 3 ? ` +${changes.length - 3} more` : '';
  return `Updated ${preview}${more} for ${employeeName}.`;
}

export interface EmailJsTemplateParams extends Record<string, string> {
  to_email: string;
  subject: string;
  action: string;
  action_color: string;
  actor_label: string;
  count_label: string;
  section_heading: string;
  employee_name: string;
  employee_code: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  timestamp: string;
  summary: string;
  total_changes: string;
  changes_text: string;
  changes_html: string;
}

export function buildModificationEmailParams(input: {
  toEmail: string;
  action: AuditAction;
  employeeName: string;
  employeeCode: string;
  actorName: string;
  actorEmail: string;
  actorRole: 'admin' | 'employee';
  summary: string;
  changes: FieldChange[];
  timestamp?: Date;
}): EmailJsTemplateParams {
  const actionColor =
    input.action === 'ADDED' || input.action === 'REQUEST_APPROVED'
      ? '#059669'
      : input.action === 'UPDATED'
        ? '#4f46e5'
        : input.action === 'LOGIN'
          ? '#0284c7'
          : input.action === 'CHANGE_REQUEST'
            ? '#d97706'
            : '#dc2626';

  const actionLabel =
    input.action === 'ADDED'
      ? 'Employee Added'
      : input.action === 'UPDATED'
        ? 'Employee Updated'
        : input.action === 'DELETED'
          ? 'Employee Deleted'
          : input.action === 'LOGIN'
            ? 'Employee Login'
            : input.action === 'CHANGE_REQUEST'
              ? 'Change Request Pending'
              : input.action === 'REQUEST_APPROVED'
                ? 'Change Request Approved'
                : 'Change Request Rejected';

  const ts = (input.timestamp ?? new Date()).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const isLogin = input.action === 'LOGIN';
  const rowsHtml =
    input.changes.length === 0
      ? `<tr><td colspan="${isLogin ? 2 : 3}" style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;">No individual details recorded.</td></tr>`
      : isLogin
        ? input.changes
            .map(
              (c) =>
                `<tr>
                  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;font-size:13px;width:36%;vertical-align:top;">${escapeHtml(c.label)}</td>
                  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:500;vertical-align:top;">${escapeHtml(c.after)}</td>
                </tr>`,
            )
            .join('')
        : input.changes
            .map(
              (c) =>
                `<tr>
                  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;font-size:13px;vertical-align:top;">${escapeHtml(c.label)}</td>
                  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;vertical-align:top;">${escapeHtml(c.before)}</td>
                  <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:500;vertical-align:top;">${escapeHtml(c.after)}</td>
                </tr>`,
            )
            .join('');

  const changesHtml = isLogin
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <thead>
      <tr style="background-color:#f8fafc;">
        <th align="left" style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">Detail</th>
        <th align="left" style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">Value</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>`
    : `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <thead>
      <tr style="background-color:#f8fafc;">
        <th align="left" style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">Field</th>
        <th align="left" style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">Previous</th>
        <th align="left" style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">New Value</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>`;

  const changesText =
    input.changes.length === 0
      ? 'No field differences recorded.'
      : isLogin
        ? input.changes.map((c) => `- ${c.label}: ${c.after}`).join('\n')
        : input.changes.map((c) => `- ${c.label}: ${c.before} -> ${c.after}`).join('\n');

  const roleLabel = input.actorRole === 'admin' ? 'Administrator' : 'Employee';
  const actorLabel = isLogin
    ? 'Signed In By'
    : input.action === 'CHANGE_REQUEST'
      ? 'Requested By'
      : 'Modified By';
  const countLabel = isLogin ? 'Details Shared' : 'Fields Changed';
  const sectionHeading = isLogin
    ? 'Employee Profile & Login Details'
    : 'Activity & Change Details (Before / After)';

  return {
    to_email: input.toEmail,
    subject: `[Meridian Directory] ${actionLabel}: ${input.employeeName}${input.employeeCode ? ` (${input.employeeCode})` : ''}`,
    action: input.action,
    action_color: actionColor,
    actor_label: actorLabel,
    count_label: countLabel,
    section_heading: sectionHeading,
    employee_name: input.employeeName,
    employee_code: input.employeeCode || '—',
    actor_name: input.actorName,
    actor_email: input.actorEmail,
    actor_role: roleLabel,
    timestamp: ts,
    summary: input.summary,
    total_changes: String(input.changes.length),
    changes_text: changesText,
    changes_html: changesHtml,
  };
}

export const EMAILJS_HTML_TEMPLATE = `<div style="background-color:#f1f5f9;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:620px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#3730a3,#0d9488);padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">Meridian Employee Directory Alert</div>
      <h1 style="margin:6px 0 0 0;font-size:20px;font-weight:700;">{{employee_name}} ({{employee_code}})</h1>
    </div>
    <div style="padding:24px;">
      <div style="display:inline-block;padding:4px 10px;border-radius:6px;background-color:{{action_color}};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.05em;">
        {{action}}
      </div>
      <p style="margin:14px 0 18px 0;font-size:14px;line-height:1.5;color:#334155;">{{summary}}</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:20px;">
        <tr>
          <td style="padding:12px 14px;font-size:12px;color:#64748b;width:35%;">{{actor_label}}</td>
          <td style="padding:12px 14px;font-size:13px;font-weight:600;color:#0f172a;">{{actor_name}} ({{actor_role}}) &middot; {{actor_email}}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">Date &amp; Time</td>
          <td style="padding:10px 14px;border-top:1px solid #e2e8f0;font-size:13px;color:#0f172a;">{{timestamp}}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">{{count_label}}</td>
          <td style="padding:10px 14px;border-top:1px solid #e2e8f0;font-size:13px;color:#0f172a;">{{total_changes}}</td>
        </tr>
      </table>
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#475569;margin-bottom:8px;">{{section_heading}}</div>
      {{{changes_html}}}
      <p style="margin:20px 0 0 0;font-size:12px;color:#94a3b8;">This automated notification was sent by Meridian Directory via EmailJS. Passwords are never included in alerts.</p>
    </div>
  </div>
</div>`;
