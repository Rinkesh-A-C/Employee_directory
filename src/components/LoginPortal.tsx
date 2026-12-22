import { useEffect, useState, type FormEvent } from 'react';
import {
  Camera,
  KeyRound,
  LogIn,
  MailCheck,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { DEPARTMENTS } from '../utils/directory';
import type { AuditLogEntry } from '../utils/audit';

export interface ActiveSession {
  role: 'admin' | 'employee';
  email: string;
  name: string;
  department?: string;
  userId?: number;
  authProvider: 'credentials' | 'google';
  token: string;
}

interface LoginPortalProps {
  adminConfigured: boolean;
  usesEnvOverride: boolean;
  usesEnvEmailOverride: boolean;
  onStatusSync: (status: {
    adminConfigured: boolean;
    usesEnvOverride: boolean;
    usesEnvEmailOverride: boolean;
  }) => void;
  onAuthenticated: (session: ActiveSession, loginAuditLog?: AuditLogEntry) => void;
  onGoogleSignIn: () => Promise<void>;
  authError: string;
}

type PortalRoleTab = 'employee' | 'admin';

export function LoginPortal({
  adminConfigured,
  usesEnvOverride,
  usesEnvEmailOverride,
  onStatusSync,
  onAuthenticated,
  onGoogleSignIn,
  authError,
}: LoginPortalProps) {
  const [roleTab, setRoleTab] = useState<PortalRoleTab>('employee');
  const [employeeMode, setEmployeeMode] = useState<'login' | 'register'>('login');

  // Employee fields
  const [empName, setEmpName] = useState('');
  const [empDepartment, setEmpDepartment] = useState<string>('Engineering');
  const [empEmail, setEmpEmail] = useState('');
  const [empPassword, setEmpPassword] = useState('');

  // Admin fields
  const [adminEmail, setAdminEmail] = useState(
    adminConfigured ? '' : 'akrinkesh@gmail.com',
  );
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    setError('');
  }, [roleTab, employeeMode]);

  useEffect(() => {
    if (!adminConfigured && !adminEmail) {
      setAdminEmail('akrinkesh@gmail.com');
    }
  }, [adminConfigured, adminEmail]);

  const handleEmployeeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    const endpoint =
      employeeMode === 'register'
        ? '/api/auth/employee/register'
        : '/api/auth/employee/login';

    if (employeeMode === 'register' && empName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!empEmail.trim() || !empPassword) {
      setError('Enter your work email and password.');
      return;
    }
    if (employeeMode === 'register' && empPassword.length < 6) {
      setError('Choose a password with at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          employeeMode === 'register'
            ? {
                fullName: empName,
                department: empDepartment,
                email: empEmail,
                password: empPassword,
              }
            : {
                email: empEmail,
                password: empPassword,
              },
        ),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: {
          role: 'employee';
          email: string;
          name: string;
          department?: string;
          userId?: number;
        };
        error?: string;
        code?: string;
        loginAuditLog?: AuditLogEntry;
      };

      if (employeeMode === 'login' && data.code === 'USE_ADMIN_TAB') {
        setAdminEmail(empEmail.trim());
        setAdminPassword('');
        setEmpPassword('');
        setRoleTab('admin');
        setInfoMsg(
          data.error ||
            'This email belongs to the Administrator. Sign in below with your admin password.',
        );
        return;
      }

      if (employeeMode === 'login' && data.code === 'ACTIVATION_REQUIRED') {
        setEmpPassword('');
        setEmployeeMode('register');
        setInfoMsg(
          data.error ||
            'Your email is in the directory, but no login password has been set yet. Enter your full name and choose a password (at least 6 characters) to activate login access.',
        );
        return;
      }

      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'Authentication failed.');
      }

      onAuthenticated(
        {
          role: 'employee',
          email: data.user.email,
          name: data.user.name,
          department: data.user.department,
          userId: data.user.userId,
          authProvider: 'credentials',
          token: data.token,
        },
        data.loginAuditLog,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (!adminEmail.trim() || !adminPassword) {
      setError('Enter both your admin email and password.');
      return;
    }

    if (!adminConfigured) {
      if (adminPassword.length < 6) {
        setError('Admin password must be at least 6 characters.');
        return;
      }
      if (adminPassword !== adminConfirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = adminConfigured
        ? '/api/auth/admin/login'
        : '/api/auth/admin/setup';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail,
          password: adminPassword,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: {
          role: 'admin';
          email: string;
          name: string;
        };
        error?: string;
        code?: string;
      };

      if (data.code === 'ALREADY_CONFIGURED') {
        onStatusSync({
          adminConfigured: true,
          usesEnvOverride: true,
          usesEnvEmailOverride,
        });
        setAdminPassword('');
        setAdminConfirmPassword('');
        setInfoMsg('An admin account is already configured. Please sign in below.');
        return;
      }
      if (data.code === 'SETUP_REQUIRED') {
        onStatusSync({
          adminConfigured: false,
          usesEnvOverride: false,
          usesEnvEmailOverride,
        });
        setInfoMsg('Create your administrator email and password to get started.');
        return;
      }

      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'Invalid administrator email or password.');
      }

      onStatusSync({
        adminConfigured: true,
        usesEnvOverride,
        usesEnvEmailOverride,
      });
      onAuthenticated({
        role: 'admin',
        email: data.user.email,
        name: data.user.name,
        authProvider: 'credentials',
        token: data.token,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in as admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await onGoogleSignIn();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FC] flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 bg-gradient-to-br from-indigo-700 via-blue-700 to-teal-600 text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div>
            <div className="text-xl font-bold tracking-tight">Meridian Directory</div>
            <h1 className="mt-6 text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-balance">
              Workforce profiles with role-based access
            </h1>
            <p className="mt-3 text-sm text-indigo-100 leading-relaxed">
              Sign in as an employee to browse the team, add profiles, and update selfies—or sign in as administrator to manage accounts, EmailJS alerts, and source exports.
            </p>
          </div>

          <ul className="space-y-4 text-sm text-indigo-50">
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
              <div>
                <div className="font-semibold text-white">Separate Login Portals</div>
                <div className="text-xs text-indigo-100 mt-0.5">
                  Dedicated Admin &amp; Employee accounts with email and password authentication.
                </div>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
              <div>
                <div className="font-semibold text-white">Live Selfie Profile Photos</div>
                <div className="text-xs text-indigo-100 mt-0.5">
                  Capture a webcam selfie or upload a photo when adding or updating records.
                </div>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <MailCheck className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
              <div>
                <div className="font-semibold text-white">Instant EmailJS Admin Alerts</div>
                <div className="text-xs text-indigo-100 mt-0.5">
                  Every employee login, add, edit, delete, or profile change request emails the admin full details via EmailJS.
                </div>
              </div>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div
            role="tablist"
            aria-label="Select login portal"
            className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'employee'}
              onClick={() => {
                setInfoMsg('');
                setRoleTab('employee');
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                roleTab === 'employee'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>Employee Login</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'admin'}
              onClick={() => {
                setInfoMsg('');
                setRoleTab('admin');
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                roleTab === 'admin'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Admin Login</span>
            </button>
          </div>

          {(error || authError) && (
            <div
              role="alert"
              className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700"
            >
              {error || authError}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="mb-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-xs text-indigo-800"
            >
              {infoMsg}
            </div>
          )}

          {roleTab === 'employee' ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {employeeMode === 'login' ? 'Employee Sign In' : 'Create Employee Account'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {employeeMode === 'login'
                      ? 'Access the directory to view teammates and update profiles.'
                      : 'Register with your work email to start using the directory.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInfoMsg('');
                    setEmployeeMode((m) => (m === 'login' ? 'register' : 'login'));
                  }}
                  className="self-start sm:self-auto text-xs font-semibold text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0 underline-offset-2 hover:underline"
                >
                  {employeeMode === 'login' ? 'New employee? Sign up' : 'Already registered? Sign in'}
                </button>
              </div>

              <form onSubmit={handleEmployeeSubmit} className="space-y-3.5">
                {employeeMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="emp-login-name" className="block text-xs font-medium text-slate-700 mb-1">
                        Full Name
                      </label>
                      <input
                        id="emp-login-name"
                        type="text"
                        value={empName}
                        onChange={(e) => setEmpName(e.target.value)}
                        placeholder="e.g. Priya Nair"
                        required
                        className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="emp-login-dept" className="block text-xs font-medium text-slate-700 mb-1">
                        Department
                      </label>
                      <select
                        id="emp-login-dept"
                        value={empDepartment}
                        onChange={(e) => setEmpDepartment(e.target.value)}
                        className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:border-indigo-600"
                      >
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="emp-login-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Work Email
                  </label>
                  <input
                    id="emp-login-email"
                    type="email"
                    autoComplete="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                    className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label htmlFor="emp-login-password" className="block text-xs font-medium text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    id="emp-login-password"
                    type="password"
                    autoComplete={employeeMode === 'register' ? 'new-password' : 'current-password'}
                    value={empPassword}
                    onChange={(e) => setEmpPassword(e.target.value)}
                    placeholder={employeeMode === 'register' ? 'At least 6 characters' : 'Enter password'}
                    required
                    className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors"
                >
                  {employeeMode === 'register' ? (
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? 'Please wait...'
                      : employeeMode === 'register'
                        ? 'Create Employee Account'
                        : 'Sign In as Employee'}
                  </span>
                </button>
              </form>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-slate-500">or</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleClick}
                disabled={googleLoading}
                className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors"
              >
                <LogIn className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {adminConfigured ? 'Administrator Sign In' : 'Set Up Administrator Account'}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {adminConfigured
                    ? 'Restricted to the directory administrator. Manage employees, EmailJS alerts, accounts, and PHP/MySQL source.'
                    : 'First-time setup: claim the administrator email and create your password.'}
                </p>
              </div>

              <form onSubmit={handleAdminSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="admin-login-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Administrator Email
                  </label>
                  <input
                    id="admin-login-email"
                    type="email"
                    autoComplete="username"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="akrinkesh@gmail.com"
                    required
                    className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label htmlFor="admin-login-password" className="block text-xs font-medium text-slate-700 mb-1">
                    {adminConfigured ? 'Administrator Password' : 'Create Admin Password'}
                  </label>
                  <input
                    id="admin-login-password"
                    type="password"
                    autoComplete={adminConfigured ? 'current-password' : 'new-password'}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder={adminConfigured ? 'Enter admin password' : 'At least 6 characters'}
                    required
                    className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>

                {!adminConfigured && (
                  <div>
                    <label htmlFor="admin-confirm-password" className="block text-xs font-medium text-slate-700 mb-1">
                      Confirm Admin Password
                    </label>
                    <input
                      id="admin-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      value={adminConfirmPassword}
                      onChange={(e) => setAdminConfirmPassword(e.target.value)}
                      placeholder="Re-enter admin password"
                      required
                      className="w-full h-10 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors"
                >
                  {adminConfigured ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <KeyRound className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? 'Verifying...'
                      : adminConfigured
                        ? 'Sign In as Admin'
                        : 'Create Admin Account'}
                  </span>
                </button>
              </form>

              <p className="text-xs text-slate-500 border-t border-slate-200 pt-4 leading-relaxed">
                {usesEnvOverride
                  ? 'Your admin password is managed via server secrets (DIRECTORY_ADMIN_PASSWORD). You can still change the admin email inside the Admin Console after signing in.'
                  : 'Once logged in, you can change your administrator email and password anytime inside the Admin Console.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
