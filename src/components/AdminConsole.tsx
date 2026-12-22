import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  KeyRound,
  LogIn,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import {
  EMAILJS_HTML_TEMPLATE,
  type AuditLogEntry,
  type ChangeRequestDTO,
  type NotificationSettingsDTO,
} from '../utils/audit';
import { sendTestEmailViaEmailJs } from '../utils/emailjsClient';
import { isSafeAvatarUrl, type Employee } from '../utils/directory';

interface EmployeeAccountDTO {
  id: number;
  email: string;
  fullName: string;
  department: string;
  isActive: boolean;
  createdAt: string;
}

interface DirectoryEmployeeLiteDTO {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  department: string;
  jobTitle: string;
}

interface AdminConsoleProps {
  adminEmail: string;
  adminName: string;
  sessionFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onAdminCredentialsUpdated: (newToken: string, newEmail: string) => void;
  onEmailConfigUpdated: () => void;
  onPendingCountChange: (count: number) => void;
  onEmployeeApproved: (employee: Employee) => void;
  onDispatchAuditEmail: (auditLog?: AuditLogEntry) => Promise<string>;
  onNotifyToast: (message: string) => void;
}

type ConsoleTab = 'requests' | 'activity' | 'emailjs' | 'accounts';

export function AdminConsole({
  adminEmail,
  adminName,
  sessionFetch,
  onAdminCredentialsUpdated,
  onEmailConfigUpdated,
  onPendingCountChange,
  onEmployeeApproved,
  onDispatchAuditEmail,
  onNotifyToast,
}: AdminConsoleProps) {
  const [tab, setTab] = useState<ConsoleTab>('requests');

  // Change Requests
  const [changeRequests, setChangeRequests] = useState<ChangeRequestDTO[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [reviewBusyId, setReviewBusyId] = useState<number | null>(null);
  const [requestError, setRequestError] = useState('');

  // Activity Log
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // EmailJS settings
  const [settings, setSettings] = useState<NotificationSettingsDTO>({
    adminEmail,
    emailjsServiceId: '',
    emailjsTemplateId: '',
    emailjsPublicKey: '',
    enabled: true,
    notifyOnAdd: true,
    notifyOnUpdate: true,
    notifyOnDelete: true,
    notifyOnLogin: true,
    notifyOnRequest: true,
    configured: false,
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [previewMode, setPreviewMode] = useState<'update' | 'login'>('update');

  // Admin account credentials
  const [accountInfo, setAccountInfo] = useState({
    adminEmail,
    usesEnvOverride: false,
    usesEnvEmailOverride: false,
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState(adminEmail);
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [credSaving, setCredSaving] = useState(false);
  const [credMsg, setCredMsg] = useState('');
  const [credError, setCredError] = useState('');

  // Registered employee accounts
  const [empAccounts, setEmpAccounts] = useState<EmployeeAccountDTO[]>([]);
  const [missingLoginEmployees, setMissingLoginEmployees] = useState<DirectoryEmployeeLiteDTO[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [draftPasswords, setDraftPasswords] = useState<Record<string, string>>({});
  const [accountActionError, setAccountActionError] = useState('');
  const [accountActionBusy, setAccountActionBusy] = useState<string>('');

  const loadChangeRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const res = await sessionFetch('/api/change-requests');
      if (res.ok) {
        const data = (await res.json()) as { requests?: ChangeRequestDTO[] };
        const list = data.requests ?? [];
        setChangeRequests(list);
        onPendingCountChange(list.filter((r) => r.status === 'pending').length);
      }
    } finally {
      setRequestsLoading(false);
    }
  }, [sessionFetch, onPendingCountChange]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await sessionFetch('/api/audit-logs');
      if (res.ok) {
        const data = (await res.json()) as { logs?: AuditLogEntry[] };
        setLogs(data.logs ?? []);
      }
    } finally {
      setLogsLoading(false);
    }
  }, [sessionFetch]);

  const loadEmailSettings = useCallback(async () => {
    try {
      const res = await sessionFetch('/api/emailjs/settings');
      if (res.ok) {
        const data = (await res.json()) as { settings?: NotificationSettingsDTO };
        if (data.settings) setSettings(data.settings);
      }
    } catch {
      // Ignore transient error
    }
  }, [sessionFetch]);

  const loadAccountsAndAdmin = useCallback(async () => {
    setAccountsLoading(true);
    try {
      const [accRes, adminRes] = await Promise.all([
        sessionFetch('/api/admin/employee-accounts'),
        sessionFetch('/api/admin/account'),
      ]);
      if (accRes.ok) {
        const data = (await accRes.json()) as {
          accounts?: EmployeeAccountDTO[];
          directoryWithoutAccount?: DirectoryEmployeeLiteDTO[];
        };
        setEmpAccounts(data.accounts ?? []);
        setMissingLoginEmployees(data.directoryWithoutAccount ?? []);
      }
      if (adminRes.ok) {
        const data = (await adminRes.json()) as {
          adminEmail: string;
          usesEnvOverride: boolean;
          usesEnvEmailOverride: boolean;
        };
        setAccountInfo(data);
        setNewAdminEmail(data.adminEmail);
      }
    } finally {
      setAccountsLoading(false);
    }
  }, [sessionFetch]);

  useEffect(() => {
    loadChangeRequests();
    loadLogs();
    loadEmailSettings();
    loadAccountsAndAdmin();
  }, [loadChangeRequests, loadLogs, loadEmailSettings, loadAccountsAndAdmin]);

  const handleReviewRequest = async (
    request: ChangeRequestDTO,
    decision: 'approve' | 'reject',
  ) => {
    setRequestError('');
    setReviewBusyId(request.id);
    try {
      const adminNote = (reviewNotes[request.id] ?? '').trim();
      const res = await sessionFetch(`/api/change-requests/${request.id}/${decision}`, {
        method: 'POST',
        body: JSON.stringify({ adminNote }),
      });
      const data = (await res.json()) as {
        employee?: Employee;
        auditLog?: AuditLogEntry;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Unable to ${decision} request.`);
      }

      if (decision === 'approve' && data.employee) {
        onEmployeeApproved(data.employee);
      }
      const emailNote = await onDispatchAuditEmail(data.auditLog);
      setReviewNotes((prev) => {
        const next = { ...prev };
        delete next[request.id];
        return next;
      });
      await Promise.all([loadChangeRequests(), loadLogs()]);
      onNotifyToast(
        decision === 'approve'
          ? `Approved changes for ${request.employeeName}${emailNote ? ` · ${emailNote}` : ''}`
          : `Declined request from ${request.employeeName}${emailNote ? ` · ${emailNote}` : ''}`,
      );
    } catch (err: unknown) {
      setRequestError(err instanceof Error ? err.message : 'Unable to process request.');
    } finally {
      setReviewBusyId(null);
    }
  };

  const handleSaveEmailSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsError('');
    setSettingsMsg('');
    setSettingsSaving(true);
    try {
      const res = await sessionFetch('/api/emailjs/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      const data = (await res.json()) as {
        settings?: NotificationSettingsDTO;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        throw new Error(data.error || 'Unable to save EmailJS settings.');
      }
      setSettings(data.settings);
      setSettingsMsg('EmailJS alert settings saved successfully.');
      onEmailConfigUpdated();
      onNotifyToast('EmailJS notification settings saved.');
    } catch (err: unknown) {
      setSettingsError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSettingsError('');
    setSettingsMsg('');
    if (!settings.emailjsServiceId || !settings.emailjsTemplateId || !settings.emailjsPublicKey) {
      setSettingsError('Enter your EmailJS Service ID, Template ID, and Public Key first.');
      return;
    }
    setTestingEmail(true);
    const result = await sendTestEmailViaEmailJs({
      serviceId: settings.emailjsServiceId,
      templateId: settings.emailjsTemplateId,
      publicKey: settings.emailjsPublicKey,
      toEmail: settings.adminEmail,
      adminName,
    });
    setTestingEmail(false);
    if (result.status === 'sent') {
      setSettingsMsg(`Test alert email sent to ${settings.adminEmail}!`);
      onNotifyToast(`Test EmailJS alert sent to ${settings.adminEmail}.`);
    } else {
      setSettingsError(`EmailJS send failed: ${result.error}`);
    }
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(EMAILJS_HTML_TEMPLATE);
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2000);
    } catch {
      setSettingsError('Unable to copy template to clipboard.');
    }
  };

  const handleUpdateCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setCredError('');
    setCredMsg('');
    if (!currentPassword.trim()) {
      setCredError('Enter your current admin password to save changes.');
      return;
    }

    const emailChanged =
      newAdminEmail.trim().toLowerCase() !== accountInfo.adminEmail.toLowerCase();
    const passChanged = newAdminPassword.trim().length > 0;

    if (!emailChanged && !passChanged) {
      setCredError('Update either the admin email or enter a new password.');
      return;
    }

    setCredSaving(true);
    try {
      const res = await sessionFetch('/api/admin/account', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword,
          newEmail: emailChanged ? newAdminEmail.trim() : undefined,
          newPassword: passChanged ? newAdminPassword.trim() : undefined,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        adminEmail?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.adminEmail) {
        throw new Error(data.error || 'Unable to update admin credentials.');
      }
      setAccountInfo((prev) => ({ ...prev, adminEmail: data.adminEmail! }));
      setCurrentPassword('');
      setNewAdminPassword('');
      setCredMsg('Administrator email/password updated successfully.');
      onAdminCredentialsUpdated(data.token, data.adminEmail);
      onNotifyToast('Administrator credentials updated.');
    } catch (err: unknown) {
      setCredError(err instanceof Error ? err.message : 'Unable to update credentials.');
    } finally {
      setCredSaving(false);
    }
  };

  const handleToggleAccount = async (acc: EmployeeAccountDTO) => {
    const res = await sessionFetch(`/api/admin/employee-accounts/${acc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !acc.isActive }),
    });
    if (res.ok) {
      const data = (await res.json()) as { account: EmployeeAccountDTO; auditLog?: AuditLogEntry };
      setEmpAccounts((prev) => prev.map((a) => (a.id === acc.id ? data.account : a)));
      const emailNote = await onDispatchAuditEmail(data.auditLog);
      await loadLogs();
      onNotifyToast(
        `${acc.fullName} account ${data.account.isActive ? 'enabled' : 'disabled'}.${emailNote ? ` ${emailNote}` : ''}`,
      );
    }
  };

  const handleDeleteAccount = async (acc: EmployeeAccountDTO) => {
    const res = await sessionFetch(`/api/admin/employee-accounts/${acc.id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      const data = (await res.json()) as { auditLog?: AuditLogEntry };
      const emailNote = await onDispatchAuditEmail(data.auditLog);
      await Promise.all([loadAccountsAndAdmin(), loadLogs()]);
      onNotifyToast(
        `Removed login account for ${acc.fullName}.${emailNote ? ` ${emailNote}` : ''}`,
      );
    }
  };

  const handleProvisionLogin = async (emp: DirectoryEmployeeLiteDTO) => {
    setAccountActionError('');
    const key = `dir-${emp.id}`;
    const pwd = (draftPasswords[key] ?? '').trim();
    if (pwd.length < 6) {
      setAccountActionError(`Enter a password of at least 6 characters for ${emp.fullName}.`);
      return;
    }
    setAccountActionBusy(key);
    try {
      const res = await sessionFetch('/api/admin/employee-accounts', {
        method: 'POST',
        body: JSON.stringify({
          fullName: emp.fullName,
          email: emp.email,
          department: emp.department,
          password: pwd,
        }),
      });
      const data = (await res.json()) as { error?: string; auditLog?: AuditLogEntry };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to create login password.');
      }
      setDraftPasswords((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      const emailNote = await onDispatchAuditEmail(data.auditLog);
      await Promise.all([loadAccountsAndAdmin(), loadLogs()]);
      onNotifyToast(
        `Login enabled for ${emp.fullName} (${emp.email}).${emailNote ? ` ${emailNote}` : ''}`,
      );
    } catch (err: unknown) {
      setAccountActionError(err instanceof Error ? err.message : 'Unable to create login.');
    } finally {
      setAccountActionBusy('');
    }
  };

  const handleResetEmployeePassword = async (acc: EmployeeAccountDTO) => {
    setAccountActionError('');
    const key = `acc-${acc.id}`;
    const pwd = (draftPasswords[key] ?? '').trim();
    if (pwd.length < 6) {
      setAccountActionError(`Enter a new password of at least 6 characters for ${acc.fullName}.`);
      return;
    }
    setAccountActionBusy(key);
    try {
      const res = await sessionFetch(`/api/admin/employee-accounts/${acc.id}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ password: pwd }),
      });
      const data = (await res.json()) as { error?: string; auditLog?: AuditLogEntry };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to reset password.');
      }
      setDraftPasswords((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      const emailNote = await onDispatchAuditEmail(data.auditLog);
      await loadLogs();
      onNotifyToast(
        `Password updated for ${acc.fullName}.${emailNote ? ` ${emailNote}` : ''}`,
      );
    } catch (err: unknown) {
      setAccountActionError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setAccountActionBusy('');
    }
  };

  const pendingCount = changeRequests.filter((r) => r.status === 'pending').length;

  return (
    <section aria-label="Admin Console" className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            tab === 'requests'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Change Requests</span>
          {pendingCount > 0 && (
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                tab === 'requests'
                  ? 'bg-white text-indigo-700'
                  : 'bg-amber-100 text-amber-800 border border-amber-200'
              }`}
            >
              {pendingCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('activity')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            tab === 'activity'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Activity className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Activity &amp; Logins ({logs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('emailjs')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            tab === 'emailjs'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
          <span>EmailJS Alerts</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('accounts')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            tab === 'accounts'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Admin &amp; Accounts</span>
        </button>
      </div>

      {tab === 'requests' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Employee Profile Change Requests
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Employees cannot modify records directly. Review proposed edits to their own profiles before approving.
              </p>
            </div>
            <button
              type="button"
              onClick={loadChangeRequests}
              disabled={requestsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${requestsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>

          {requestError && (
            <div role="alert" className="mx-5 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
              {requestError}
            </div>
          )}

          {changeRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No profile change requests yet. When an employee requests permission to edit their own details, it will appear here.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {changeRequests.map((req) => {
                const isBusy = reviewBusyId === req.id;
                const photoChanged = req.changes.some((c) => c.field === 'avatarUrl');
                return (
                  <div key={req.id} className="p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {req.status === 'pending' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span>PENDING</span>
                            </span>
                          ) : req.status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              <span>APPROVED</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border bg-rose-50 text-rose-700 border-rose-200">
                              <XCircle className="w-3 h-3" aria-hidden="true" />
                              <span>REJECTED</span>
                            </span>
                          )}
                          <span className="text-sm font-semibold text-slate-900">
                            {req.employeeName}
                          </span>
                          <span className="text-xs font-mono text-slate-500">
                            {req.employeeCode}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Requested by <strong className="text-slate-700">{req.requestedByName}</strong> ({req.requestedByEmail}) ·{' '}
                          {new Date(req.createdAt).toLocaleString()}
                        </p>
                        {req.reason && (
                          <p className="text-xs text-slate-700">
                            Employee note: <span className="italic">&ldquo;{req.reason}&rdquo;</span>
                          </p>
                        )}
                        {req.adminNote && (
                          <p className="text-xs text-indigo-800">
                            Admin note: <span className="font-medium">{req.adminNote}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {photoChanged && req.proposed.avatarUrl && isSafeAvatarUrl(req.proposed.avatarUrl) && (
                      <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <img
                          src={req.proposed.avatarUrl}
                          alt={`Proposed photo for ${req.employeeName}`}
                          className="w-12 h-12 rounded-lg object-cover border border-slate-200"
                        />
                        <span className="text-xs text-slate-600">
                          New selfie / profile photo attached with this request.
                        </span>
                      </div>
                    )}

                    {req.changes.length > 0 && (
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="py-2 px-3 font-semibold">Field</th>
                              <th className="py-2 px-3 font-semibold">Current</th>
                              <th className="py-2 px-3 font-semibold">Requested</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {req.changes.map((c, idx) => (
                              <tr key={`${req.id}-${c.field}-${idx}`}>
                                <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                                  {c.label}
                                </td>
                                <td className="py-2 px-3 text-slate-500 break-words max-w-[260px]">
                                  {c.before}
                                </td>
                                <td className="py-2 px-3 text-slate-900 font-medium break-words max-w-[260px]">
                                  {c.after}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {req.status === 'pending' && (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                        <input
                          type="text"
                          value={reviewNotes[req.id] ?? ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Optional note for employee..."
                          aria-label={`Admin note for ${req.employeeName}`}
                          className="flex-1 h-9 px-3 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-indigo-600"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewRequest(req, 'approve')}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isBusy ? 'Processing...' : 'Approve & Apply'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReviewRequest(req, 'reject')}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 disabled:opacity-50 rounded-lg whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'activity' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Directory Activity &amp; Employee Login Log
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                All admin edits, employee login events, and change request reviews, with EmailJS delivery tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={loadLogs}
              disabled={logsLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>

          {!settings.configured && (
            <div className="mx-5 mt-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
              <span>
                EmailJS keys aren&apos;t saved yet, so events are logged here as <strong>Email Not Configured</strong>. Connect your EmailJS account to start emailing every profile change and employee login to <strong>{settings.adminEmail}</strong>.
              </span>
              <button
                type="button"
                onClick={() => setTab('emailjs')}
                className="self-start sm:self-auto px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 rounded-md whitespace-nowrap shrink-0"
              >
                Configure EmailJS
              </button>
            </div>
          )}

          {logs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No activity recorded yet. Employee logins, edits, and requests will appear here.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {logs.map((entry) => {
                const isLogin = entry.action === 'LOGIN';
                const actionStyle =
                  entry.action === 'ADDED' || entry.action === 'REQUEST_APPROVED'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : entry.action === 'UPDATED'
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : entry.action === 'LOGIN'
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : entry.action === 'CHANGE_REQUEST'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200';

                return (
                  <div key={entry.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border ${actionStyle}`}
                          >
                            {isLogin && <LogIn className="w-3 h-3" aria-hidden="true" />}
                            <span>{entry.action.replace('_', ' ')}</span>
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {entry.targetEmployeeName}
                          </span>
                          {entry.targetEmployeeCode && (
                            <span className="text-xs font-mono text-slate-500">
                              {entry.targetEmployeeCode}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600">{entry.summary}</p>
                        <p className="text-xs text-slate-500">
                          By <strong className="text-slate-700">{entry.actorName}</strong> (
                          {entry.actorRole === 'admin' ? 'Admin' : 'Employee'} · {entry.actorEmail}) ·{' '}
                          {new Date(entry.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="text-xs font-medium shrink-0">
                        {entry.emailStatus === 'sent' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Email Sent</span>
                          </span>
                        ) : entry.emailStatus === 'failed' ? (
                          <span
                            className="inline-flex items-center gap-1 text-rose-700"
                            title={entry.emailError}
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Email Failed</span>
                          </span>
                        ) : (
                          <span className="text-slate-500">Email Not Configured</span>
                        )}
                      </div>
                    </div>

                    {entry.changes.length > 0 && (
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-50 text-slate-600">
                            {isLogin ? (
                              <tr>
                                <th className="py-2 px-3 font-semibold w-44">Detail</th>
                                <th className="py-2 px-3 font-semibold">Value</th>
                              </tr>
                            ) : (
                              <tr>
                                <th className="py-2 px-3 font-semibold">Field</th>
                                <th className="py-2 px-3 font-semibold">Previous</th>
                                <th className="py-2 px-3 font-semibold">New Value</th>
                              </tr>
                            )}
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {entry.changes.map((c, idx) =>
                              isLogin ? (
                                <tr key={`${entry.id}-${c.field}-${idx}`}>
                                  <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                                    {c.label}
                                  </td>
                                  <td className="py-2 px-3 text-slate-900 font-medium break-words">
                                    {c.after}
                                  </td>
                                </tr>
                              ) : (
                                <tr key={`${entry.id}-${c.field}-${idx}`}>
                                  <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                                    {c.label}
                                  </td>
                                  <td className="py-2 px-3 text-slate-500 break-words max-w-[260px]">
                                    {c.before}
                                  </td>
                                  <td className="py-2 px-3 text-slate-900 font-medium break-words max-w-[260px]">
                                    {c.after}
                                  </td>
                                </tr>
                              ),
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'emailjs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveEmailSettings}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                EmailJS Admin Notification Setup
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Connect your free EmailJS account (<span className="font-mono">emailjs.com</span>) to email every employee profile field change (name, email, phone, role, department, location, status, manager, start date, skills, bio, photo), account change, and employee login details (event type, profile info, sign-in method, time, browser/device, IP). Passwords are never sent.
              </p>
            </div>

            {settingsError && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                {settingsError}
              </div>
            )}
            {settingsMsg && (
              <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700">
                {settingsMsg}
              </div>
            )}

            <div>
              <label htmlFor="ejs-admin-email" className="block text-xs font-medium text-slate-700 mb-1">
                Admin Recipient Email
              </label>
              <input
                id="ejs-admin-email"
                type="email"
                required
                value={settings.adminEmail}
                onChange={(e) => setSettings((s) => ({ ...s, adminEmail: e.target.value }))}
                placeholder="akrinkesh@gmail.com"
                className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ejs-service-id" className="block text-xs font-medium text-slate-700 mb-1">
                  Service ID
                </label>
                <input
                  id="ejs-service-id"
                  type="text"
                  value={settings.emailjsServiceId}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, emailjsServiceId: e.target.value }))
                  }
                  placeholder="service_xxxxxxx"
                  className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="ejs-template-id" className="block text-xs font-medium text-slate-700 mb-1">
                  Template ID
                </label>
                <input
                  id="ejs-template-id"
                  type="text"
                  value={settings.emailjsTemplateId}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, emailjsTemplateId: e.target.value }))
                  }
                  placeholder="template_xxxxxxx"
                  className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ejs-public-key" className="block text-xs font-medium text-slate-700 mb-1">
                Public Key
              </label>
              <input
                id="ejs-public-key"
                type="text"
                value={settings.emailjsPublicKey}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, emailjsPublicKey: e.target.value }))
                }
                placeholder="Your EmailJS Public Key"
                className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2.5 text-xs">
              <label className="flex items-center gap-2.5 font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Enable automatic EmailJS alerts</span>
              </label>
              <div className="pl-6 flex flex-wrap gap-4 text-slate-600">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.notifyOnAdd}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, notifyOnAdd: e.target.checked }))
                    }
                  />
                  <span>Employee Added</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.notifyOnUpdate}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, notifyOnUpdate: e.target.checked }))
                    }
                  />
                  <span>Employee Updated</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.notifyOnDelete}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, notifyOnDelete: e.target.checked }))
                    }
                  />
                  <span>Employee Deleted</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.notifyOnRequest}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, notifyOnRequest: e.target.checked }))
                    }
                  />
                  <span>Change Requests</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.notifyOnLogin}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, notifyOnLogin: e.target.checked }))
                    }
                  />
                  <span>Employee Logins</span>
                </label>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={settingsSaving}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg"
              >
                {settingsSaving ? 'Saving...' : 'Save Settings'}
              </button>
              <button
                type="button"
                onClick={handleSendTestEmail}
                disabled={testingEmail}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50 rounded-lg"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{testingEmail ? 'Sending Test...' : 'Send Test Email'}</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Admin Email Preview
                  </h3>
                  <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('update')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        previewMode === 'update'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Profile Change
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('login')}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        previewMode === 'login'
                          ? 'bg-white text-sky-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Employee Login
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md"
                >
                  {copiedTemplate ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedTemplate ? 'Copied HTML' : 'Copy EmailJS HTML Template'}</span>
                </button>
              </div>
              <div className="p-4 bg-slate-100">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden text-xs">
                  <div className="bg-gradient-to-r from-indigo-700 to-teal-600 text-white px-4 py-3">
                    <div className="text-[10px] uppercase tracking-wider text-indigo-100">
                      Meridian Employee Directory Alert
                    </div>
                    <div className="font-bold text-sm mt-0.5">
                      {previewMode === 'login' ? 'Priya Nair (EMP-1003)' : 'Priya Nair (EMP-1003)'}
                    </div>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-white font-bold text-[10px] ${
                          previewMode === 'login' ? 'bg-sky-600' : 'bg-indigo-600'
                        }`}
                      >
                        {previewMode === 'login' ? 'LOGIN' : 'UPDATED'}
                      </span>
                      <span className="text-slate-600">
                        {previewMode === 'login'
                          ? 'Priya Nair signed in to Meridian Employee Directory.'
                          : 'Updated Job Title, Phone Number, Location for Priya Nair.'}
                      </span>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 text-[11px] text-slate-600">
                      <div>
                        <span className="text-slate-400">
                          {previewMode === 'login' ? 'Signed In By:' : 'Modified By:'}
                        </span>{' '}
                        <strong className="text-slate-800">
                          {previewMode === 'login'
                            ? 'Priya Nair (Employee) · priya@company.com'
                            : 'Administrator (Admin) · ' + settings.adminEmail}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400">To:</span>{' '}
                        <strong className="text-slate-800">{settings.adminEmail}</strong>
                      </div>
                    </div>
                    {previewMode === 'login' ? (
                      <table className="w-full text-left border border-slate-200 rounded overflow-hidden">
                        <thead className="bg-slate-50 text-slate-600 text-[10px] uppercase">
                          <tr>
                            <th className="py-1.5 px-2.5 w-36">Detail</th>
                            <th className="py-1.5 px-2.5">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-[11px]">
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Event Type</td>
                            <td className="py-1.5 px-2.5">Employee Sign-In</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Employee ID</td>
                            <td className="py-1.5 px-2.5 font-mono">EMP-1003</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Role &amp; Dept</td>
                            <td className="py-1.5 px-2.5">Product Designer · Design</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Phone / Location</td>
                            <td className="py-1.5 px-2.5">+1 555-0148 · Austin, TX</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Sign-In Method</td>
                            <td className="py-1.5 px-2.5">Email &amp; Password</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Device &amp; IP</td>
                            <td className="py-1.5 px-2.5">Chrome on Windows · 203.0.113.10</td>
                          </tr>
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full text-left border border-slate-200 rounded overflow-hidden">
                        <thead className="bg-slate-50 text-slate-600 text-[10px] uppercase">
                          <tr>
                            <th className="py-1.5 px-2.5">Field</th>
                            <th className="py-1.5 px-2.5">Previous</th>
                            <th className="py-1.5 px-2.5">New Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-[11px]">
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Job Title</td>
                            <td className="py-1.5 px-2.5 text-slate-500">Product Designer</td>
                            <td className="py-1.5 px-2.5 font-medium">Director of Design</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Phone Number</td>
                            <td className="py-1.5 px-2.5 text-slate-500">+1 555-0148</td>
                            <td className="py-1.5 px-2.5 font-medium">+1 555-0199</td>
                          </tr>
                          <tr>
                            <td className="py-1.5 px-2.5 font-semibold">Location</td>
                            <td className="py-1.5 px-2.5 text-slate-500">Austin, TX</td>
                            <td className="py-1.5 px-2.5 font-medium">New York, NY</td>
                          </tr>
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800">EmailJS Template Setup:</p>
                <p>
                  Set <strong>To Email</strong> to <code className="font-mono text-indigo-700">{'{{to_email}}'}</code>,{' '}
                  <strong>Subject</strong> to <code className="font-mono text-indigo-700">{'{{subject}}'}</code>, and switch the body editor to <strong>HTML Code</strong> and paste the copied template.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'accounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleUpdateCredentials}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Change Admin Email &amp; Password
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Current admin: <strong className="text-slate-900">{accountInfo.adminEmail}</strong>
              </p>
            </div>

            {credError && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                {credError}
              </div>
            )}
            {credMsg && (
              <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700">
                {credMsg}
              </div>
            )}

            <div>
              <label htmlFor="adm-new-email" className="block text-xs font-medium text-slate-700 mb-1">
                Administrator Email
              </label>
              <input
                id="adm-new-email"
                type="email"
                disabled={accountInfo.usesEnvEmailOverride}
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm disabled:bg-slate-50 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label htmlFor="adm-new-password" className="block text-xs font-medium text-slate-700 mb-1">
                New Password (optional)
              </label>
              <input
                id="adm-new-password"
                type="password"
                disabled={accountInfo.usesEnvOverride}
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                placeholder={
                  accountInfo.usesEnvOverride
                    ? 'Managed by DIRECTORY_ADMIN_PASSWORD secret'
                    : 'Leave blank to keep current password'
                }
                className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm disabled:bg-slate-50 focus:outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label htmlFor="adm-current-password" className="block text-xs font-medium text-slate-700 mb-1">
                Current Password (required to confirm)
              </label>
              <input
                id="adm-current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current admin password"
                required
                className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
              />
            </div>

            <button
              type="submit"
              disabled={credSaving}
              className="w-full h-10 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg"
            >
              {credSaving ? 'Updating...' : 'Save Admin Credentials'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            {accountActionError && (
              <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                {accountActionError}
              </div>
            )}

            {missingLoginEmployees.length > 0 && (
              <div className="bg-white border border-amber-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-amber-100 bg-amber-50/60">
                  <h2 className="text-base font-bold text-slate-900">
                    Directory Employees Without Login Access ({missingLoginEmployees.length})
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Set an initial password so these employees can sign in from the Employee Login tab.
                  </p>
                </div>
                <div className="divide-y divide-slate-200">
                  {missingLoginEmployees.map((emp) => {
                    const key = `dir-${emp.id}`;
                    return (
                      <div
                        key={emp.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {emp.fullName}{' '}
                            <span className="text-xs font-mono font-normal text-slate-500">
                              {emp.employeeCode}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 truncate">{emp.email}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="password"
                            value={draftPasswords[key] ?? ''}
                            onChange={(e) =>
                              setDraftPasswords((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            placeholder="Set password (6+)"
                            aria-label={`Set password for ${emp.fullName}`}
                            className="h-9 w-40 px-2.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-indigo-600"
                          />
                          <button
                            type="button"
                            disabled={accountActionBusy === key}
                            onClick={() => handleProvisionLogin(emp)}
                            className="inline-flex items-center gap-1 h-9 px-3 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg whitespace-nowrap"
                          >
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{accountActionBusy === key ? 'Saving...' : 'Enable Login'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Registered Employee Login Accounts
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Reset passwords, enable/disable access, or remove logins.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadAccountsAndAdmin}
                  disabled={accountsLoading}
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                  aria-label="Refresh employee accounts"
                >
                  <RefreshCw className={`w-4 h-4 ${accountsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              </div>

              {empAccounts.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No employee login passwords are set yet. Enable logins above or let employees sign up on the Employee Login tab.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {empAccounts.map((acc) => {
                    const key = `acc-${acc.id}`;
                    return (
                      <div
                        key={acc.id}
                        className="px-5 py-3.5 flex flex-col gap-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">
                              {acc.fullName}{' '}
                              <span
                                className={`text-xs font-semibold ml-1.5 ${
                                  acc.isActive ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                · {acc.isActive ? 'Active' : 'Disabled'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {acc.email} · {acc.department}
                            </div>
                          </div>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleAccount(acc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-slate-200 hover:bg-slate-50 rounded-md font-medium text-slate-700"
                            >
                              {acc.isActive ? (
                                <>
                                  <UserX className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                                  <span>Disable</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                                  <span>Enable</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAccount(acc)}
                              aria-label={`Delete ${acc.fullName} account`}
                              className="p-1.5 border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="password"
                            value={draftPasswords[key] ?? ''}
                            onChange={(e) =>
                              setDraftPasswords((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            placeholder="New password (6+ chars)"
                            aria-label={`Reset password for ${acc.fullName}`}
                            className="h-8 w-44 px-2.5 border border-slate-200 rounded-md text-xs focus:outline-none focus:border-indigo-600"
                          />
                          <button
                            type="button"
                            disabled={accountActionBusy === key}
                            onClick={() => handleResetEmployeePassword(acc)}
                            className="h-8 px-3 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50 rounded-md whitespace-nowrap"
                          >
                            {accountActionBusy === key ? 'Updating...' : 'Reset Password'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
