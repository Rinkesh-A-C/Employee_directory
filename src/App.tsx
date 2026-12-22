import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  LogOut,
  MailCheck,
  ShieldCheck,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  computeDirectoryStats,
  filterAndSortEmployees,
  formatEmployeesCsv,
  type Employee,
  type EmployeeInput,
  type SortDirection,
  type SortField,
} from './utils/directory';
import type { AuditLogEntry, ChangeRequestDTO, EmailJsPublicConfig } from './utils/audit';
import { sendModificationEmailViaEmailJs } from './utils/emailjsClient';
import { announceDirectoryEvent } from './utils/soundVoice';
import type { BundleFile } from './utils/phpMysqlBundle';
import { LoginPortal, type ActiveSession } from './components/LoginPortal';
import { TopBar, type ActiveTab } from './components/TopBar';
import { StatsStrip } from './components/StatsStrip';
import { DirectoryControls, type ViewMode } from './components/DirectoryControls';
import { EmployeeTable } from './components/EmployeeTable';
import { EmployeeGrid } from './components/EmployeeGrid';
import { EmployeeDetailDrawer } from './components/EmployeeDetailDrawer';
import { EmployeeFormModal } from './components/EmployeeFormModal';
import { DepartmentOverview } from './components/DepartmentOverview';
import { MyRequestsPanel } from './components/MyRequestsPanel';
import { AdminConsole } from './components/AdminConsole';
import { PhpMysqlModal } from './components/PhpMysqlModal';

const SOUND_PREF_KEY = 'meridian_voice_sound_enabled';

export default function App() {
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [authError, setAuthError] = useState('');

  const [adminConfigured, setAdminConfigured] = useState(true);
  const [usesEnvOverride, setUsesEnvOverride] = useState(false);
  const [usesEnvEmailOverride, setUsesEnvEmailOverride] = useState(false);

  const [emailConfig, setEmailConfig] = useState<EmailJsPublicConfig | null>(null);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const stored = window.localStorage.getItem(SOUND_PREF_KEY);
      return stored === null ? true : stored === 'true';
    } catch {
      return true;
    }
  });

  const [toastMessage, setToastMessage] = useState('');

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [activeTab, setActiveTab] = useState<ActiveTab>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [sortBy, setSortBy] = useState<SortField>('fullName');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formMode, setFormMode] = useState<'add' | 'edit' | 'request'>('add');
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const [myRequests, setMyRequests] = useState<ChangeRequestDTO[]>([]);
  const [myRequestsLoading, setMyRequestsLoading] = useState(false);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const [pendingLoginAuditLog, setPendingLoginAuditLog] = useState<AuditLogEntry | null>(null);

  const [phpModalOpen, setPhpModalOpen] = useState(false);
  const [phpFiles, setPhpFiles] = useState<BundleFile[]>([]);
  const [phpLoading, setPhpLoading] = useState(false);
  const [phpError, setPhpError] = useState('');

  const isAdmin = session?.role === 'admin';

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(''), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (!res.ok) return;
      const data = (await res.json()) as {
        adminConfigured?: boolean;
        usesEnvOverride?: boolean;
        usesEnvEmailOverride?: boolean;
      };
      setAdminConfigured(Boolean(data.adminConfigured));
      setUsesEnvOverride(Boolean(data.usesEnvOverride));
      setUsesEnvEmailOverride(Boolean(data.usesEnvEmailOverride));
    } catch {
      // Ignore transient failure
    }
  }, []);

  useEffect(() => {
    fetchAuthStatus();
    const onFocus = () => fetchAuthStatus();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchAuthStatus]);

  const sessionFetch = useCallback(
    async (url: string, init: RequestInit = {}): Promise<Response> => {
      if (!session) {
        throw new Error('Please sign in first.');
      }

      let bearer = session.token;
      if (session.authProvider === 'google' && auth.currentUser) {
        bearer = await auth.currentUser.getIdToken();
      }

      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${bearer}`);
      if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        setSession(null);
        setEmployees([]);
        setEmailConfig(null);
      }
      return res;
    },
    [session],
  );

  const loadEmailConfig = useCallback(async () => {
    if (!session) return;
    try {
      const res = await sessionFetch('/api/emailjs/public-config');
      if (res.ok) {
        const data = (await res.json()) as { config?: EmailJsPublicConfig };
        setEmailConfig(data.config ?? null);
      }
    } catch {
      // Ignore transient error
    }
  }, [session, sessionFetch]);

  const fetchEmployees = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setLoadError('');
    try {
      const response = await sessionFetch('/api/employees');
      const data = (await response.json()) as { employees?: Employee[]; error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Unable to load directory records.');
      }
      setEmployees(data.employees ?? []);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to connect to the directory service.',
      );
    } finally {
      setLoading(false);
    }
  }, [session, sessionFetch]);

  const loadMyRequests = useCallback(async () => {
    if (!session || session.role === 'admin') return;
    setMyRequestsLoading(true);
    try {
      const res = await sessionFetch('/api/change-requests/mine');
      if (res.ok) {
        const data = (await res.json()) as { requests?: ChangeRequestDTO[] };
        const list = data.requests ?? [];
        setMyRequests(list);
        setPendingRequestCount(list.filter((r) => r.status === 'pending').length);
      }
    } finally {
      setMyRequestsLoading(false);
    }
  }, [session, sessionFetch]);

  const loadAdminPendingCount = useCallback(async () => {
    if (!session || session.role !== 'admin') return;
    try {
      const res = await sessionFetch('/api/change-requests');
      if (res.ok) {
        const data = (await res.json()) as { requests?: ChangeRequestDTO[] };
        setPendingRequestCount((data.requests ?? []).filter((r) => r.status === 'pending').length);
      }
    } catch {
      // Ignore transient error
    }
  }, [session, sessionFetch]);

  useEffect(() => {
    if (session) {
      fetchEmployees();
      loadEmailConfig();
      if (session.role === 'admin') {
        loadAdminPendingCount();
      } else {
        loadMyRequests();
      }
    }
  }, [session, fetchEmployees, loadEmailConfig, loadAdminPendingCount, loadMyRequests]);

  const dispatchModificationEmail = useCallback(
    async (auditLog?: AuditLogEntry, configOverride?: EmailJsPublicConfig | null) => {
      if (!auditLog) return '';
      const activeConfig = configOverride ?? emailConfig;
      const result = await sendModificationEmailViaEmailJs(activeConfig, {
        action: auditLog.action,
        employeeName: auditLog.targetEmployeeName,
        employeeCode: auditLog.targetEmployeeCode,
        actorName: auditLog.actorName,
        actorEmail: auditLog.actorEmail,
        actorRole: auditLog.actorRole,
        summary: auditLog.summary,
        changes: auditLog.changes,
      });

      try {
        await sessionFetch(`/api/audit-logs/${auditLog.id}/email-status`, {
          method: 'PATCH',
          body: JSON.stringify(result),
        });
      } catch {
        // Ignore status sync errors
      }

      if (result.status === 'sent') {
        return 'Admin notified via EmailJS.';
      }
      if (result.status === 'failed') {
        return 'EmailJS alert failed — check Admin Console.';
      }
      return '';
    },
    [emailConfig, sessionFetch],
  );

  // Dispatch employee login alert via EmailJS right after login config is loaded
  useEffect(() => {
    if (!session || !pendingLoginAuditLog || !emailConfig) return;
    const logToSend = pendingLoginAuditLog;
    setPendingLoginAuditLog(null);
    void dispatchModificationEmail(logToSend, emailConfig).then((note) => {
      if (note) {
        showToast(`Signed in as ${session.name} · ${note}`);
      }
    });
  }, [session, pendingLoginAuditLog, emailConfig, dispatchModificationEmail, showToast]);

  const ownEmployee = useMemo(() => {
    if (!session || session.role === 'admin') return null;
    const mail = session.email.trim().toLowerCase();
    return employees.find((e) => e.email.trim().toLowerCase() === mail) ?? null;
  }, [session, employees]);

  const stats = useMemo(() => computeDirectoryStats(employees), [employees]);

  const filteredEmployees = useMemo(
    () =>
      filterAndSortEmployees(employees, {
        query: searchQuery,
        department: selectedDepartment,
        status: selectedStatus,
        sortBy,
        sortDir,
      }),
    [employees, searchQuery, selectedDepartment, selectedStatus, sortBy, sortDir],
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedDepartment !== 'All' ||
    selectedStatus !== 'All';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedDepartment('All');
    setSelectedStatus('All');
  };

  const handleToggleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      window.localStorage.setItem(SOUND_PREF_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
    if (next) {
      announceDirectoryEvent('unlock', true);
      showToast('Voice and sound alerts enabled.');
    } else {
      showToast('Voice and sound alerts muted.');
    }
  };

  const handleAuthenticated = (
    nextSession: ActiveSession,
    loginAuditLog?: AuditLogEntry,
  ) => {
    setAuthError('');
    setSession(nextSession);
    setPendingLoginAuditLog(loginAuditLog ?? null);
    setActiveTab('directory');
    announceDirectoryEvent('unlock', soundEnabled);
    showToast(
      `Signed in as ${nextSession.name} (${nextSession.role === 'admin' ? 'Admin' : 'Employee'}).`,
    );
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    const cred = await signInWithGoogle();
    const idToken = await cred.user.getIdToken();
    const res = await fetch('/api/auth/google/session', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = (await res.json()) as {
      user?: {
        role: 'admin' | 'employee';
        email: string;
        name: string;
      };
      loginAuditLog?: AuditLogEntry;
      error?: string;
    };
    if (!res.ok || !data.user) {
      throw new Error(data.error || 'Google sign-in could not be verified.');
    }
    handleAuthenticated(
      {
        role: data.user.role,
        email: data.user.email,
        name: data.user.name,
        authProvider: 'google',
        token: idToken,
      },
      data.loginAuditLog,
    );
  };

  const handleSignOut = async () => {
    if (session?.authProvider === 'google') {
      try {
        await logOut();
      } catch {
        // Ignore Firebase sign-out error
      }
    }
    setSession(null);
    setEmployees([]);
    setSelectedEmployee(null);
    setEditingEmployee(null);
    setFormModalOpen(false);
    setMyRequests([]);
    setPendingRequestCount(0);
    setPendingLoginAuditLog(null);
    setPhpModalOpen(false);
    setPhpFiles([]);
    setEmailConfig(null);
    setActiveTab('directory');
    fetchAuthStatus();
  };

  const handleOpenPhpBundle = async () => {
    if (!isAdmin) return;
    setPhpModalOpen(true);
    setPhpLoading(true);
    setPhpError('');
    try {
      const res = await sessionFetch('/api/php-bundle');
      const data = (await res.json()) as { files?: BundleFile[]; error?: string };
      if (!res.ok || !data.files) {
        throw new Error(data.error || 'Unable to load PHP & MySQL source files.');
      }
      setPhpFiles(data.files);
    } catch (err: unknown) {
      setPhpError(
        err instanceof Error ? err.message : 'Unable to load PHP & MySQL source files.',
      );
    } finally {
      setPhpLoading(false);
    }
  };

  const handleSaveEmployee = async (
    input: EmployeeInput,
    employeeId?: number,
    reason?: string,
  ) => {
    if (formMode === 'request') {
      if (!employeeId) throw new Error('Select your own profile to request edits.');
      const response = await sessionFetch('/api/change-requests', {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          proposed: input,
          reason: reason ?? '',
        }),
      });
      const data = (await response.json()) as {
        request?: ChangeRequestDTO;
        auditLog?: AuditLogEntry;
        error?: string;
      };
      if (!response.ok || !data.request) {
        announceDirectoryEvent('error', soundEnabled);
        throw new Error(data.error || 'Failed to submit edit request.');
      }
      const emailNote = await dispatchModificationEmail(data.auditLog);
      await loadMyRequests();
      setActiveTab('requests');
      showToast(
        emailNote
          ? `Edit request sent to admin · ${emailNote}`
          : 'Edit request sent to admin for approval.',
      );
      return;
    }

    const endpoint = employeeId ? `/api/employees/${employeeId}` : '/api/employees';
    const method = employeeId ? 'PUT' : 'POST';

    const response = await sessionFetch(endpoint, {
      method,
      body: JSON.stringify(input),
    });

    const data = (await response.json()) as {
      employee?: Employee;
      auditLog?: AuditLogEntry;
      error?: string;
    };
    if (!response.ok || !data.employee) {
      announceDirectoryEvent('error', soundEnabled);
      throw new Error(data.error || 'Failed to save employee record.');
    }

    const saved = data.employee;
    setEmployees((prev) => {
      if (employeeId) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [...prev, saved];
    });

    const emailNote = await dispatchModificationEmail(data.auditLog);

    if (employeeId) {
      announceDirectoryEvent('update', soundEnabled, saved.fullName);
      showToast(
        emailNote
          ? `Employee updated: ${saved.fullName} · ${emailNote}`
          : `Employee updated: ${saved.fullName}`,
      );
    } else {
      announceDirectoryEvent('add', soundEnabled, saved.fullName);
      showToast(
        emailNote
          ? `Employee added: ${saved.fullName} · ${emailNote}`
          : `Employee added: ${saved.fullName}`,
      );
    }
  };

  const handleDeleteEmployee = async (employee: Employee) => {
    const response = await sessionFetch(`/api/employees/${employee.id}`, {
      method: 'DELETE',
    });
    const data = (await response.json()) as {
      deleted?: boolean;
      auditLog?: AuditLogEntry;
      error?: string;
    };
    if (!response.ok || !data.deleted) {
      announceDirectoryEvent('error', soundEnabled);
      throw new Error(data.error || 'Failed to remove employee.');
    }

    setEmployees((prev) => prev.filter((item) => item.id !== employee.id));
    setSelectedEmployee(null);
    const emailNote = await dispatchModificationEmail(data.auditLog);
    announceDirectoryEvent('delete', soundEnabled, employee.fullName);
    showToast(
      emailNote
        ? `Employee deleted: ${employee.fullName} · ${emailNote}`
        : `Employee deleted: ${employee.fullName}`,
    );
  };

  const handleExportCsv = () => {
    const csv = formatEmployeesCsv(filteredEmployees);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'meridian-employee-directory.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSelectDepartmentFromOverview = (dept: string) => {
    setSelectedDepartment(dept);
    setActiveTab('directory');
  };

  if (!session) {
    return (
      <LoginPortal
        adminConfigured={adminConfigured}
        usesEnvOverride={usesEnvOverride}
        usesEnvEmailOverride={usesEnvEmailOverride}
        onStatusSync={(next) => {
          setAdminConfigured(next.adminConfigured);
          setUsesEnvOverride(next.usesEnvOverride);
          setUsesEnvEmailOverride(next.usesEnvEmailOverride);
        }}
        onAuthenticated={handleAuthenticated}
        onGoogleSignIn={handleGoogleSignIn}
        authError={authError}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FC] text-slate-900 overflow-x-hidden">
      <TopBar
        activeTab={activeTab}
        isAdmin={isAdmin}
        pendingRequestCount={pendingRequestCount}
        onSelectTab={setActiveTab}
        onOpenPhpBundle={handleOpenPhpBundle}
        onAddEmployee={() => {
          setFormMode('add');
          setEditingEmployee(null);
          setFormModalOpen(true);
        }}
      />

      <main className="flex-1 min-w-0 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <section
          aria-label="Directory workspace banner"
          className="bg-gradient-to-br from-indigo-700 via-blue-700 to-teal-600 text-white rounded-xl p-6 sm:p-7 border border-indigo-800/30"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                {activeTab === 'directory'
                  ? 'Company Employee Directory'
                  : activeTab === 'departments'
                    ? 'Departments & Locations'
                    : activeTab === 'requests'
                      ? 'My Profile Change Requests'
                      : 'Administrator Console'}
              </h1>
              <p className="mt-1.5 text-sm text-indigo-100 max-w-2xl">
                {activeTab === 'directory'
                  ? isAdmin
                    ? 'Manage staff profiles, selfie photos, employee logins, and EmailJS alerts.'
                    : 'Browse teammate profiles. Only admins can modify other employees—request permission to update your own details.'
                  : activeTab === 'departments'
                    ? 'Overview of organizational headcount across functional departments and regional hubs.'
                    : activeTab === 'requests'
                      ? 'Track profile change requests you submitted for administrator approval.'
                      : 'Approve employee change requests, monitor logins and edits, configure EmailJS alerts, and manage accounts.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{soundEnabled ? 'Voice Alerts On' : 'Voice Alerts Muted'}</span>
              </button>

              {isAdmin && emailConfig && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
                >
                  <MailCheck className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  <span>
                    {emailConfig.configured && emailConfig.enabled
                      ? 'EmailJS Ready'
                      : 'Setup EmailJS'}
                  </span>
                </button>
              )}

              <div className="flex items-center gap-2.5 bg-white text-slate-800 rounded-lg px-3 py-1.5 min-h-[38px]">
                {isAdmin ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                ) : (
                  <User className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                )}
                <span className="text-xs font-medium truncate max-w-[160px]">
                  {session.name}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-semibold text-indigo-700 whitespace-nowrap">
                  {isAdmin ? 'Admin' : 'Employee'}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-rose-700 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {activeTab === 'admin' && isAdmin ? (
          <AdminConsole
            adminEmail={session.email}
            adminName={session.name}
            sessionFetch={sessionFetch}
            onAdminCredentialsUpdated={(newToken, newEmail) => {
              setSession((prev) =>
                prev ? { ...prev, token: newToken, email: newEmail } : prev,
              );
            }}
            onEmailConfigUpdated={loadEmailConfig}
            onPendingCountChange={setPendingRequestCount}
            onEmployeeApproved={(updated) => {
              setEmployees((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
            }}
            onDispatchAuditEmail={dispatchModificationEmail}
            onNotifyToast={showToast}
          />
        ) : activeTab === 'requests' && !isAdmin ? (
          <MyRequestsPanel
            ownEmployee={ownEmployee}
            requests={myRequests}
            loading={myRequestsLoading}
            onRefresh={loadMyRequests}
            onRequestEditOwnProfile={(emp) => {
              setFormMode('request');
              setEditingEmployee(emp);
              setFormModalOpen(true);
            }}
          />
        ) : (
          <>
            <StatsStrip
              stats={stats}
              filteredCount={filteredEmployees.length}
              isFiltered={hasActiveFilters}
            />

            {loadError ? (
              <div
                role="alert"
                className="bg-white border border-rose-200 rounded-xl p-8 text-center space-y-3"
              >
                <h2 className="text-base font-semibold text-slate-900">
                  Unable to load directory records
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">{loadError}</p>
                <button
                  type="button"
                  onClick={fetchEmployees}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : activeTab === 'departments' ? (
              <DepartmentOverview
                stats={stats}
                employees={employees}
                onFilterByDepartment={handleSelectDepartmentFromOverview}
              />
            ) : (
              <div className="space-y-4">
                <DirectoryControls
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedDepartment={selectedDepartment}
                  onSelectDepartment={setSelectedDepartment}
                  selectedStatus={selectedStatus}
                  onSelectStatus={setSelectedStatus}
                  viewMode={viewMode}
                  onChangeViewMode={setViewMode}
                  onExportCsv={handleExportCsv}
                  resultCount={filteredEmployees.length}
                  hasActiveFilters={hasActiveFilters}
                  onClearFilters={handleClearFilters}
                />

                {loading ? (
                  <div
                    aria-busy="true"
                    aria-label="Loading employees"
                    className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
                  >
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div key={idx} className="px-5 py-4 flex items-center gap-4 animate-pulse">
                        <div className="h-9 w-9 rounded-lg bg-slate-200 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 w-40 bg-slate-200 rounded" />
                          <div className="h-3 w-24 bg-slate-100 rounded" />
                        </div>
                        <div className="hidden sm:block h-3.5 w-32 bg-slate-100 rounded" />
                        <div className="hidden md:block h-3.5 w-28 bg-slate-100 rounded" />
                      </div>
                    ))}
                  </div>
                ) : filteredEmployees.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-3">
                    <div className="mx-auto w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                      <Users className="w-5 h-5 text-indigo-600" aria-hidden="true" />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {employees.length === 0
                        ? 'No employees in the directory yet'
                        : 'No employees match your search'}
                    </h2>
                    <p className="text-sm text-slate-600 max-w-md mx-auto">
                      {employees.length === 0
                        ? 'Add your first team member to start building your searchable company directory.'
                        : 'Try adjusting your search keywords, department filter, or employment status.'}
                    </p>
                    <div className="pt-1">
                      {employees.length === 0 ? (
                        isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setFormMode('add');
                              setEditingEmployee(null);
                              setFormModalOpen(true);
                            }}
                            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
                          >
                            Add First Employee
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors"
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </div>
                ) : viewMode === 'table' ? (
                  <EmployeeTable
                    employees={filteredEmployees}
                    sortBy={sortBy}
                    sortDir={sortDir}
                    onToggleSort={handleToggleSort}
                    onSelectEmployee={setSelectedEmployee}
                  />
                ) : (
                  <EmployeeGrid
                    employees={filteredEmployees}
                    onSelectEmployee={setSelectedEmployee}
                  />
                )}
              </div>
            )}
          </>
        )}
      </main>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg border border-slate-700 max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Meridian Employee Directory</span>
          {isAdmin ? (
            <button
              type="button"
              onClick={handleOpenPhpBundle}
              className="inline-flex items-center gap-1.5 text-indigo-700 hover:text-indigo-900 underline-offset-2 hover:underline font-medium"
            >
              <Code2 className="w-3 h-3" aria-hidden="true" />
              <span>View Bootstrap + PHP + MySQL Source</span>
            </button>
          ) : (
            <span>All directory modifications notify the administrator via EmailJS</span>
          )}
        </div>
      </footer>

      <EmployeeDetailDrawer
        employee={selectedEmployee}
        isAdmin={isAdmin}
        currentUserEmail={session.email}
        onClose={() => setSelectedEmployee(null)}
        onEdit={(emp) => {
          setSelectedEmployee(null);
          setFormMode('edit');
          setEditingEmployee(emp);
          setFormModalOpen(true);
        }}
        onRequestEdit={(emp) => {
          setSelectedEmployee(null);
          setFormMode('request');
          setEditingEmployee(emp);
          setFormModalOpen(true);
        }}
        onDelete={handleDeleteEmployee}
      />

      <EmployeeFormModal
        isOpen={formModalOpen}
        mode={formMode}
        editingEmployee={editingEmployee}
        soundEnabled={soundEnabled}
        onClose={() => {
          setFormModalOpen(false);
          setEditingEmployee(null);
        }}
        onSave={handleSaveEmployee}
      />

      <PhpMysqlModal
        isOpen={phpModalOpen}
        files={phpFiles}
        loading={phpLoading}
        error={phpError}
        onClose={() => setPhpModalOpen(false)}
      />
    </div>
  );
}
