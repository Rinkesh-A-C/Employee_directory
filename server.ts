import 'dotenv/config';
import express, { type Response } from 'express';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  claimInitialAdminAccount,
  getAdminPasscodeStatus,
  getResolvedAdminEmail,
  updateAdminCredentials,
  verifyAdminCredentials,
} from './src/db/admin.ts';
import {
  deleteEmployeeAccount,
  findDirectoryEmployeeByEmail,
  findEmployeeAccountByEmail,
  getEmployeeAccountById,
  listDirectoryEmployeesWithoutAccount,
  listEmployeeAccounts,
  registerEmployeeAccount,
  resetEmployeePasswordById,
  setEmployeeAccountActive,
  verifyEmployeeCredentials,
} from './src/db/accounts.ts';
import {
  createEmployeeRecord,
  deleteEmployeeRecord,
  getEmployeeById,
  getOrCreateUser,
  listEmployees,
  updateEmployeeRecord,
} from './src/db/employees.ts';
import {
  createChangeRequest,
  getChangeRequestById,
  listAllChangeRequests,
  listChangeRequestsByEmail,
  markChangeRequestReviewed,
} from './src/db/changeRequests.ts';
import {
  getNotificationSettings,
  getPublicEmailJsConfig,
  listAuditLogs,
  recordAuditLog,
  updateAuditLogEmailStatus,
  updateNotificationSettings,
} from './src/db/notifications.ts';
import {
  createSessionToken,
  verifySessionToken,
} from './src/lib/admin-passcode.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { requireAdmin, requireSession, type AuthRequest } from './src/middleware/auth.ts';
import {
  buildAuditSummary,
  buildLoginDetails,
  computeEmployeeChanges,
} from './src/utils/audit.ts';
import {
  filterAndSortEmployees,
  validateEmployeeInput,
  type Employee,
  type EmployeeInput,
  type SortDirection,
  type SortField,
} from './src/utils/directory.ts';
import { PHP_MYSQL_BUNDLE } from './src/utils/phpMysqlBundle.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.use(express.json({ limit: '2mb' }));

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress ?? '').trim().slice(0, 64);
}

function toEmployeeDto(record: {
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
}): Employee {
  return {
    id: record.id,
    employeeCode: record.employeeCode,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    jobTitle: record.jobTitle,
    department: record.department,
    location: record.location,
    employmentStatus: record.employmentStatus,
    managerName: record.managerName,
    startDate: record.startDate,
    avatarUrl: record.avatarUrl,
    bio: record.bio,
    skills: record.skills,
  };
}

function handleError(res: Response, error: unknown, fallbackMessage: string, context: string) {
  const statusCode =
    typeof error === 'object' && error !== null && 'statusCode' in error
      ? Number((error as { statusCode?: unknown }).statusCode)
      : 500;
  if (statusCode >= 500) {
    console.error(`${context} error:`, error);
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  res.status(statusCode).json({ error: message });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public auth portal status (does not leak private secrets or directory PII)
app.get('/api/auth/status', async (_req, res) => {
  try {
    const status = await getAdminPasscodeStatus();
    res.json({
      adminConfigured: status.configured,
      usesEnvOverride: status.usesEnvOverride,
      usesEnvEmailOverride: status.usesEnvEmailOverride,
    });
  } catch (error) {
    handleError(res, error, 'Unable to check authentication status.', 'GET /api/auth/status');
  }
});

// Verify active session token (works for email/password or Google sign-in)
app.get('/api/auth/me', requireSession, (req: AuthRequest, res) => {
  res.json({ user: req.session });
});

// First-run atomic Admin account claim (only allowed when no admin password exists)
app.post('/api/auth/admin/setup', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid administrator email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 6 and 128 characters.' });
      return;
    }

    const adminEmail = await claimInitialAdminAccount(email, password);
    const token = createSessionToken({
      role: 'admin',
      email: adminEmail,
      name: 'Administrator',
    });

    res.status(201).json({
      token,
      user: {
        role: 'admin',
        email: adminEmail,
        name: 'Administrator',
        authProvider: 'credentials',
      },
    });
  } catch (error: unknown) {
    const statusCode =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number((error as { statusCode?: unknown }).statusCode)
        : 500;
    if (statusCode >= 500) {
      console.error('POST /api/auth/admin/setup error:', error);
    }
    const message = error instanceof Error ? error.message : 'Unable to create admin account.';
    res.status(statusCode).json({
      error: message,
      code: statusCode === 409 ? 'ALREADY_CONFIGURED' : undefined,
    });
  }
});

// Separate Admin Login (Email + Password)
app.post('/api/auth/admin/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Enter both your admin email and password.' });
      return;
    }

    const status = await getAdminPasscodeStatus();
    if (!status.configured) {
      res.status(409).json({
        error: 'No admin account has been configured yet. Set up your admin account first.',
        code: 'SETUP_REQUIRED',
      });
      return;
    }

    const result = await verifyAdminCredentials(email, password);
    if (!result.valid) {
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    const token = createSessionToken({
      role: 'admin',
      email: result.adminEmail,
      name: 'Administrator',
    });

    res.json({
      token,
      user: {
        role: 'admin',
        email: result.adminEmail,
        name: 'Administrator',
        authProvider: 'credentials',
      },
    });
  } catch (error) {
    handleError(res, error, 'Unable to sign in as administrator.', 'POST /api/auth/admin/login');
  }
});

// Separate Employee Registration (Email + Password)
app.post('/api/auth/employee/register', async (req, res) => {
  try {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const department = typeof req.body?.department === 'string' ? req.body.department.trim() : 'Engineering';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid work email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const adminEmail = await getResolvedAdminEmail();
    if (email === adminEmail) {
      res.status(400).json({
        error: 'This email belongs to the administrator. Use the Admin Login tab instead.',
      });
      return;
    }

    const account = await registerEmployeeAccount({
      email,
      fullName,
      department,
      password,
    });

    const token = createSessionToken({
      role: 'employee',
      email: account.email,
      name: account.fullName,
      department: account.department,
      userId: account.id,
    });

    const dirMatch = await findDirectoryEmployeeByEmail(account.email);
    const loginChanges = buildLoginDetails({
      employeeName: dirMatch?.fullName || account.fullName,
      employeeEmail: account.email,
      employeeCode: dirMatch?.employeeCode,
      jobTitle: dirMatch?.jobTitle,
      department: dirMatch?.department || account.department,
      phone: dirMatch?.phone,
      location: dirMatch?.location,
      employmentStatus: dirMatch?.employmentStatus,
      managerName: dirMatch?.managerName,
      startDate: dirMatch?.startDate,
      eventType: 'register',
      authProvider: 'credentials',
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'],
    });
    const loginAuditLog = await recordAuditLog({
      action: 'LOGIN',
      actorRole: 'employee',
      actorName: account.fullName,
      actorEmail: account.email,
      targetEmployeeId: dirMatch?.id ?? null,
      targetEmployeeCode: dirMatch?.employeeCode ?? '',
      targetEmployeeName: dirMatch?.fullName || account.fullName,
      summary: buildAuditSummary('LOGIN', dirMatch?.fullName || account.fullName, loginChanges),
      changes: loginChanges,
    });

    res.status(201).json({
      token,
      user: {
        role: 'employee',
        email: account.email,
        name: account.fullName,
        department: account.department,
        userId: account.id,
        authProvider: 'credentials',
      },
      loginAuditLog,
    });
  } catch (error) {
    handleError(res, error, 'Unable to create employee account.', 'POST /api/auth/employee/register');
  }
});

// Separate Employee Login (Email + Password)
app.post('/api/auth/employee/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Enter both your employee email and password.' });
      return;
    }

    const adminEmail = await getResolvedAdminEmail();
    if (email === adminEmail) {
      res.status(400).json({
        error: 'This email belongs to the Administrator. Switch to the Admin Login tab to sign in.',
        code: 'USE_ADMIN_TAB',
      });
      return;
    }

    const existingAccount = await findEmployeeAccountByEmail(email);
    if (!existingAccount) {
      const dirEmployee = await findDirectoryEmployeeByEmail(email);
      if (dirEmployee) {
        res.status(409).json({
          error:
            'Your email is in the directory, but no login password has been set yet. Create your password to activate login access.',
          code: 'ACTIVATION_REQUIRED',
        });
        return;
      }
      res.status(401).json({
        error:
          'No login account found for this email. Click "New employee? Sign up" to register first.',
        code: 'ACCOUNT_NOT_FOUND',
      });
      return;
    }

    const account = await verifyEmployeeCredentials(email, password);
    if (!account) {
      res.status(401).json({ error: 'Incorrect password for this employee email.' });
      return;
    }

    const token = createSessionToken({
      role: 'employee',
      email: account.email,
      name: account.fullName,
      department: account.department,
      userId: account.id,
    });

    const dirMatch = await findDirectoryEmployeeByEmail(account.email);
    const loginChanges = buildLoginDetails({
      employeeName: dirMatch?.fullName || account.fullName,
      employeeEmail: account.email,
      employeeCode: dirMatch?.employeeCode,
      jobTitle: dirMatch?.jobTitle,
      department: dirMatch?.department || account.department,
      phone: dirMatch?.phone,
      location: dirMatch?.location,
      employmentStatus: dirMatch?.employmentStatus,
      managerName: dirMatch?.managerName,
      startDate: dirMatch?.startDate,
      eventType: 'login',
      authProvider: 'credentials',
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'],
    });
    const loginAuditLog = await recordAuditLog({
      action: 'LOGIN',
      actorRole: 'employee',
      actorName: account.fullName,
      actorEmail: account.email,
      targetEmployeeId: dirMatch?.id ?? null,
      targetEmployeeCode: dirMatch?.employeeCode ?? '',
      targetEmployeeName: dirMatch?.fullName || account.fullName,
      summary: buildAuditSummary('LOGIN', dirMatch?.fullName || account.fullName, loginChanges),
      changes: loginChanges,
    });

    res.json({
      token,
      user: {
        role: 'employee',
        email: account.email,
        name: account.fullName,
        department: account.department,
        userId: account.id,
        authProvider: 'credentials',
      },
      loginAuditLog,
    });
  } catch (error) {
    handleError(res, error, 'Unable to sign in.', 'POST /api/auth/employee/login');
  }
});

// Exchange a verified Firebase Google ID token for role metadata
app.post('/api/auth/google/session', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Google sign-in token.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email ?? '').trim().toLowerCase();
    const adminEmail = await getResolvedAdminEmail();
    const isAdmin = Boolean(decoded.email_verified && email && email === adminEmail);
    const displayName =
      typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : email;

    await getOrCreateUser(decoded.uid, email, displayName);

    let loginAuditLog = undefined;
    if (!isAdmin && email) {
      const dirMatch = await findDirectoryEmployeeByEmail(email);
      const loginChanges = buildLoginDetails({
        employeeName: dirMatch?.fullName || displayName,
        employeeEmail: email,
        employeeCode: dirMatch?.employeeCode,
        jobTitle: dirMatch?.jobTitle,
        department: dirMatch?.department,
        phone: dirMatch?.phone,
        location: dirMatch?.location,
        employmentStatus: dirMatch?.employmentStatus,
        managerName: dirMatch?.managerName,
        startDate: dirMatch?.startDate,
        eventType: 'login',
        authProvider: 'google',
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'],
      });
      loginAuditLog = await recordAuditLog({
        action: 'LOGIN',
        actorRole: 'employee',
        actorName: displayName,
        actorEmail: email,
        targetEmployeeId: dirMatch?.id ?? null,
        targetEmployeeCode: dirMatch?.employeeCode ?? '',
        targetEmployeeName: dirMatch?.fullName || displayName,
        summary: buildAuditSummary('LOGIN', dirMatch?.fullName || displayName, loginChanges),
        changes: loginChanges,
      });
    }

    res.json({
      user: {
        role: isAdmin ? 'admin' : 'employee',
        email,
        name: displayName,
        uid: decoded.uid,
        authProvider: 'google',
      },
      loginAuditLog,
    });
  } catch (error) {
    handleError(res, error, 'Unable to verify Google sign-in.', 'POST /api/auth/google/session');
  }
});

// Admin-only: fetch current admin account info & change email/password
app.get('/api/admin/account', requireSession, requireAdmin, async (_req, res) => {
  try {
    const [status, adminEmail] = await Promise.all([
      getAdminPasscodeStatus(),
      getResolvedAdminEmail(),
    ]);
    res.json({
      adminEmail,
      usesEnvOverride: status.usesEnvOverride,
      usesEnvEmailOverride: status.usesEnvEmailOverride,
    });
  } catch (error) {
    handleError(res, error, 'Unable to load admin account settings.', 'GET /api/admin/account');
  }
});

app.put('/api/admin/account', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
    const newEmail =
      typeof req.body?.newEmail === 'string' ? req.body.newEmail.trim().toLowerCase() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    if (!currentPassword) {
      res.status(400).json({ error: 'Enter your current admin password to confirm changes.' });
      return;
    }
    if (!newEmail && !newPassword) {
      res.status(400).json({ error: 'Provide a new admin email or a new password.' });
      return;
    }
    if (newEmail && !isValidEmail(newEmail)) {
      res.status(400).json({ error: 'Enter a valid new administrator email address.' });
      return;
    }
    if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const updated = await updateAdminCredentials({
      currentPassword,
      newEmail: newEmail || undefined,
      newPassword: newPassword || undefined,
    });

    const refreshedToken = createSessionToken({
      role: 'admin',
      email: updated.adminEmail,
      name: 'Administrator',
    });

    res.json({
      token: refreshedToken,
      adminEmail: updated.adminEmail,
      updated: true,
    });
  } catch (error) {
    handleError(res, error, 'Unable to update admin credentials.', 'PUT /api/admin/account');
  }
});

// Admin-only: manage registered employee accounts
app.get('/api/admin/employee-accounts', requireSession, requireAdmin, async (_req, res) => {
  try {
    const adminEmail = await getResolvedAdminEmail();
    const [accounts, directoryWithoutAccount] = await Promise.all([
      listEmployeeAccounts(),
      listDirectoryEmployeesWithoutAccount(adminEmail),
    ]);
    res.json({ accounts, directoryWithoutAccount });
  } catch (error) {
    handleError(res, error, 'Unable to load employee accounts.', 'GET /api/admin/employee-accounts');
  }
});

app.post('/api/admin/employee-accounts', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const department =
      typeof req.body?.department === 'string' ? req.body.department.trim() : 'Engineering';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Enter the employee full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const adminEmail = await getResolvedAdminEmail();
    if (email === adminEmail) {
      res.status(400).json({ error: 'Cannot create an employee login with the admin email.' });
      return;
    }

    const account = await registerEmployeeAccount({ email, fullName, department, password });
    const dirMatch = await findDirectoryEmployeeByEmail(account.email);
    const auditLog = await recordAuditLog({
      action: 'UPDATED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: dirMatch?.id ?? null,
      targetEmployeeCode: dirMatch?.employeeCode ?? '',
      targetEmployeeName: account.fullName,
      summary: `Enabled employee login access for ${account.fullName} (${account.email}).`,
      changes: [
        { field: 'loginAccess', label: 'Login Access', before: 'Not enabled', after: 'Enabled' },
        { field: 'loginEmail', label: 'Login Email', before: '—', after: account.email },
      ],
    });
    res.status(201).json({ account, auditLog });
  } catch (error) {
    handleError(res, error, 'Unable to create employee login.', 'POST /api/admin/employee-accounts');
  }
});

app.patch('/api/admin/employee-accounts/:id/password', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid account ID.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    const updated = await resetEmployeePasswordById(id, password);
    if (!updated) {
      res.status(404).json({ error: 'Employee account not found.' });
      return;
    }
    const dirMatch = await findDirectoryEmployeeByEmail(updated.email);
    const auditLog = await recordAuditLog({
      action: 'UPDATED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: dirMatch?.id ?? null,
      targetEmployeeCode: dirMatch?.employeeCode ?? '',
      targetEmployeeName: updated.fullName,
      summary: `Reset login password for ${updated.fullName} (${updated.email}).`,
      changes: [
        {
          field: 'password',
          label: 'Login Password',
          before: 'Previous password',
          after: 'Reset (hidden for security)',
        },
      ],
    });
    res.json({ account: updated, auditLog });
  } catch (error) {
    handleError(res, error, 'Unable to reset password.', 'PATCH /api/admin/employee-accounts/:id/password');
  }
});

app.patch('/api/admin/employee-accounts/:id', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid account ID.' });
      return;
    }
    const isActive = Boolean(req.body?.isActive);
    const existing = await getEmployeeAccountById(id);
    if (!existing) {
      res.status(404).json({ error: 'Employee account not found.' });
      return;
    }
    const updated = await setEmployeeAccountActive(id, isActive);
    if (!updated) {
      res.status(404).json({ error: 'Employee account not found.' });
      return;
    }
    const dirMatch = await findDirectoryEmployeeByEmail(updated.email);
    const auditLog = await recordAuditLog({
      action: 'UPDATED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: dirMatch?.id ?? null,
      targetEmployeeCode: dirMatch?.employeeCode ?? '',
      targetEmployeeName: updated.fullName,
      summary: `${updated.isActive ? 'Enabled' : 'Disabled'} login access for ${updated.fullName} (${updated.email}).`,
      changes: [
        {
          field: 'isActive',
          label: 'Login Account Status',
          before: existing.isActive ? 'Active' : 'Disabled',
          after: updated.isActive ? 'Active' : 'Disabled',
        },
      ],
    });
    res.json({ account: updated, auditLog });
  } catch (error) {
    handleError(res, error, 'Unable to update account status.', 'PATCH /api/admin/employee-accounts/:id');
  }
});

app.delete('/api/admin/employee-accounts/:id', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid account ID.' });
      return;
    }
    const existing = await getEmployeeAccountById(id);
    if (!existing) {
      res.status(404).json({ error: 'Employee account not found.' });
      return;
    }
    const deleted = await deleteEmployeeAccount(id);
    if (!deleted) {
      res.status(404).json({ error: 'Employee account not found.' });
      return;
    }
    const dirMatch = await findDirectoryEmployeeByEmail(existing.email);
    const auditLog = await recordAuditLog({
      action: 'DELETED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: dirMatch?.id ?? null,
      targetEmployeeCode: dirMatch?.employeeCode ?? '',
      targetEmployeeName: existing.fullName,
      summary: `Removed login access account for ${existing.fullName} (${existing.email}).`,
      changes: [
        {
          field: 'loginAccess',
          label: 'Login Account',
          before: existing.email,
          after: 'Removed',
        },
      ],
    });
    res.json({ deleted: true, id, auditLog });
  } catch (error) {
    handleError(res, error, 'Unable to delete account.', 'DELETE /api/admin/employee-accounts/:id');
  }
});

// EmailJS config (safe public fields for triggering notifications on client modifications)
app.get('/api/emailjs/public-config', requireSession, async (_req, res) => {
  try {
    const config = await getPublicEmailJsConfig();
    res.json({ config });
  } catch (error) {
    handleError(res, error, 'Unable to load email alert config.', 'GET /api/emailjs/public-config');
  }
});

// Admin-only: view & update EmailJS settings
app.get('/api/emailjs/settings', requireSession, requireAdmin, async (_req, res) => {
  try {
    const settings = await getNotificationSettings();
    res.json({ settings });
  } catch (error) {
    handleError(res, error, 'Unable to load EmailJS settings.', 'GET /api/emailjs/settings');
  }
});

app.put('/api/emailjs/settings', requireSession, requireAdmin, async (req, res) => {
  try {
    const adminEmail =
      typeof req.body?.adminEmail === 'string' ? req.body.adminEmail.trim().toLowerCase() : '';
    const emailjsServiceId =
      typeof req.body?.emailjsServiceId === 'string' ? req.body.emailjsServiceId.trim() : '';
    const emailjsTemplateId =
      typeof req.body?.emailjsTemplateId === 'string' ? req.body.emailjsTemplateId.trim() : '';
    const emailjsPublicKey =
      typeof req.body?.emailjsPublicKey === 'string' ? req.body.emailjsPublicKey.trim() : '';

    if (!isValidEmail(adminEmail)) {
      res.status(400).json({ error: 'Enter a valid alert recipient email address.' });
      return;
    }

    const settings = await updateNotificationSettings({
      adminEmail,
      emailjsServiceId,
      emailjsTemplateId,
      emailjsPublicKey,
      enabled: Boolean(req.body?.enabled),
      notifyOnAdd: Boolean(req.body?.notifyOnAdd),
      notifyOnUpdate: Boolean(req.body?.notifyOnUpdate),
      notifyOnDelete: Boolean(req.body?.notifyOnDelete),
      notifyOnLogin: req.body?.notifyOnLogin === undefined ? true : Boolean(req.body.notifyOnLogin),
      notifyOnRequest: req.body?.notifyOnRequest === undefined ? true : Boolean(req.body.notifyOnRequest),
    });

    res.json({ settings });
  } catch (error) {
    handleError(res, error, 'Unable to save EmailJS settings.', 'PUT /api/emailjs/settings');
  }
});

// Admin-only: view activity / modification log
app.get('/api/audit-logs', requireSession, requireAdmin, async (_req, res) => {
  try {
    const logs = await listAuditLogs(80);
    res.json({ logs });
  } catch (error) {
    handleError(res, error, 'Unable to load activity log.', 'GET /api/audit-logs');
  }
});

// Any signed-in actor may record delivery status for the audit entry they just created
app.patch('/api/audit-logs/:id/email-status', requireSession, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid log ID.' });
      return;
    }
    const status = String(req.body?.status ?? '');
    if (status !== 'sent' && status !== 'skipped' && status !== 'failed') {
      res.status(400).json({ error: 'Invalid email status.' });
      return;
    }
    const errorText = typeof req.body?.error === 'string' ? req.body.error : '';
    const updated = await updateAuditLogEmailStatus(
      id,
      status,
      errorText,
      session.role === 'admin' ? undefined : session.email,
    );
    if (!updated) {
      res.status(404).json({ error: 'Audit log entry not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    handleError(res, error, 'Unable to update email status.', 'PATCH /api/audit-logs/:id/email-status');
  }
});

// Admin-only: PHP & MySQL source bundle
app.get('/api/php-bundle', requireSession, requireAdmin, (_req, res) => {
  res.json({ files: PHP_MYSQL_BUNDLE });
});

// Authenticated directory read (Admin or Employee)
app.get('/api/employees', requireSession, async (req, res) => {
  try {
    const allEmployees = await listEmployees();
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const department = typeof req.query.department === 'string' ? req.query.department : 'All';
    const status = typeof req.query.status === 'string' ? req.query.status : 'All';
    const sortBy = (typeof req.query.sort === 'string' ? req.query.sort : 'fullName') as SortField;
    const sortDir = (typeof req.query.dir === 'string' ? req.query.dir : 'asc') as SortDirection;

    const filtered = filterAndSortEmployees(allEmployees, {
      query,
      department,
      status,
      sortBy,
      sortDir,
    });

    res.json({ employees: filtered, totalCount: allEmployees.length });
  } catch (error) {
    handleError(res, error, 'Failed to load employees.', 'GET /api/employees');
  }
});

// Create employee (Admin only — records diff & returns EmailJS notification payload)
app.post('/api/employees', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const payload = (req.body ?? {}) as Partial<EmployeeInput>;
    const validationErrors = validateEmployeeInput(payload);
    if (Object.keys(validationErrors).length > 0) {
      res.status(400).json({ error: 'Please fix the highlighted form errors.', fields: validationErrors });
      return;
    }

    const created = await createEmployeeRecord(payload as EmployeeInput, session.uid);
    const employee = toEmployeeDto(created);
    const changes = computeEmployeeChanges(null, employee, 'ADDED');
    const summary = buildAuditSummary('ADDED', employee.fullName, changes);
    const auditLog = await recordAuditLog({
      action: 'ADDED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: employee.id,
      targetEmployeeCode: employee.employeeCode,
      targetEmployeeName: employee.fullName,
      summary,
      changes,
    });

    res.status(201).json({ employee, auditLog });
  } catch (error) {
    handleError(res, error, 'Failed to create employee.', 'POST /api/employees');
  }
});

// Update employee (Admin only — employees must use /api/change-requests for their own profile)
app.put('/api/employees/:id', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid employee ID.' });
      return;
    }

    const payload = (req.body ?? {}) as Partial<EmployeeInput>;
    const validationErrors = validateEmployeeInput(payload);
    if (Object.keys(validationErrors).length > 0) {
      res.status(400).json({ error: 'Please fix the highlighted form errors.', fields: validationErrors });
      return;
    }

    const existing = await getEmployeeById(id);
    if (!existing) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const updated = await updateEmployeeRecord(id, payload as EmployeeInput);
    if (!updated) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const beforeDto = toEmployeeDto(existing);
    const afterDto = toEmployeeDto(updated);
    const changes = computeEmployeeChanges(beforeDto, afterDto, 'UPDATED');
    const summary = buildAuditSummary('UPDATED', afterDto.fullName, changes);
    const auditLog = await recordAuditLog({
      action: 'UPDATED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: afterDto.id,
      targetEmployeeCode: afterDto.employeeCode,
      targetEmployeeName: afterDto.fullName,
      summary,
      changes,
    });

    res.json({ employee: afterDto, auditLog });
  } catch (error) {
    handleError(res, error, 'Failed to update employee.', 'PUT /api/employees/:id');
  }
});

// Employee self-edit change requests (requires admin approval before applying)
app.get('/api/change-requests/mine', requireSession, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const requests = await listChangeRequestsByEmail(session.email, 50);
    res.json({ requests });
  } catch (error) {
    handleError(res, error, 'Unable to load your change requests.', 'GET /api/change-requests/mine');
  }
});

app.get('/api/change-requests', requireSession, requireAdmin, async (_req, res) => {
  try {
    const requests = await listAllChangeRequests(100);
    res.json({ requests });
  } catch (error) {
    handleError(res, error, 'Unable to load change requests.', 'GET /api/change-requests');
  }
});

app.post('/api/change-requests', requireSession, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const employeeId = Number.parseInt(String(req.body?.employeeId ?? ''), 10);
    if (!Number.isInteger(employeeId) || employeeId <= 0) {
      res.status(400).json({ error: 'Invalid employee ID.' });
      return;
    }

    const existing = await getEmployeeById(employeeId);
    if (!existing) {
      res.status(404).json({ error: 'Employee profile not found.' });
      return;
    }

    if (
      session.role !== 'admin' &&
      existing.email.trim().toLowerCase() !== session.email.trim().toLowerCase()
    ) {
      res.status(403).json({
        error: 'You can only request changes to your own employee profile.',
      });
      return;
    }

    const rawProposed = (req.body?.proposed ?? {}) as Partial<EmployeeInput>;
    // Always lock email to existing record email so employees cannot impersonate another account
    const lockedProposed: Partial<EmployeeInput> = {
      ...rawProposed,
      email: existing.email,
    };
    const validationErrors = validateEmployeeInput(lockedProposed);
    if (Object.keys(validationErrors).length > 0) {
      res.status(400).json({ error: 'Please fix the highlighted form errors.', fields: validationErrors });
      return;
    }

    const beforeDto = toEmployeeDto(existing);
    const afterPreview: Employee = {
      ...beforeDto,
      fullName: lockedProposed.fullName!.trim(),
      email: existing.email,
      phone: lockedProposed.phone!.trim(),
      jobTitle: lockedProposed.jobTitle!.trim(),
      department: lockedProposed.department!.trim(),
      location: lockedProposed.location!.trim(),
      employmentStatus: lockedProposed.employmentStatus!.trim(),
      managerName: (lockedProposed.managerName ?? '').trim(),
      startDate: lockedProposed.startDate!.trim(),
      avatarUrl: (lockedProposed.avatarUrl ?? '').trim(),
      skills: (lockedProposed.skills ?? '').trim(),
      bio: (lockedProposed.bio ?? '').trim(),
    };

    const changes = computeEmployeeChanges(beforeDto, afterPreview, 'CHANGE_REQUEST');
    if (changes.length === 0) {
      res.status(400).json({ error: 'No changes detected to submit for approval.' });
      return;
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    const request = await createChangeRequest({
      employeeId: beforeDto.id,
      employeeCode: beforeDto.employeeCode,
      employeeName: beforeDto.fullName,
      employeeEmail: beforeDto.email,
      requestedByEmail: session.email,
      requestedByName: session.name,
      reason,
      proposed: lockedProposed as EmployeeInput,
      changes,
    });

    const summaryBase = buildAuditSummary('CHANGE_REQUEST', beforeDto.fullName, changes);
    const summary = reason ? `${summaryBase} Note: "${reason}"` : summaryBase;
    const auditLog = await recordAuditLog({
      action: 'CHANGE_REQUEST',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: beforeDto.id,
      targetEmployeeCode: beforeDto.employeeCode,
      targetEmployeeName: beforeDto.fullName,
      summary,
      changes,
    });

    res.status(201).json({ request, auditLog });
  } catch (error) {
    handleError(res, error, 'Unable to submit change request.', 'POST /api/change-requests');
  }
});

app.post('/api/change-requests/:id/approve', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const pending = await getChangeRequestById(id);
    if (!pending) {
      res.status(404).json({ error: 'Change request not found.' });
      return;
    }
    if (pending.status !== 'pending') {
      res.status(409).json({ error: 'This request has already been reviewed.' });
      return;
    }

    const existing = await getEmployeeById(pending.employeeId);
    if (!existing) {
      res.status(404).json({ error: 'Target employee record no longer exists.' });
      return;
    }

    const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 500) : '';
    // Apply approved request while preserving the record email
    const safeProposed: EmployeeInput = {
      ...pending.proposed,
      email: existing.email,
    };

    const reviewed = await markChangeRequestReviewed(id, 'approved', session.email, adminNote);
    if (!reviewed) {
      res.status(409).json({ error: 'This request has already been reviewed.' });
      return;
    }

    const updated = await updateEmployeeRecord(existing.id, safeProposed);
    if (!updated) {
      res.status(404).json({ error: 'Failed to apply approved changes.' });
      return;
    }

    const beforeDto = toEmployeeDto(existing);
    const afterDto = toEmployeeDto(updated);
    const changes = computeEmployeeChanges(beforeDto, afterDto, 'REQUEST_APPROVED');
    const summaryBase = buildAuditSummary('REQUEST_APPROVED', afterDto.fullName, changes);
    const summary = adminNote ? `${summaryBase} Admin note: "${adminNote}"` : summaryBase;

    const auditLog = await recordAuditLog({
      action: 'REQUEST_APPROVED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: afterDto.id,
      targetEmployeeCode: afterDto.employeeCode,
      targetEmployeeName: afterDto.fullName,
      summary,
      changes,
    });

    res.json({ request: reviewed, employee: afterDto, auditLog });
  } catch (error) {
    handleError(res, error, 'Unable to approve change request.', 'POST /api/change-requests/:id/approve');
  }
});

app.post('/api/change-requests/:id/reject', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 500) : '';
    const reviewed = await markChangeRequestReviewed(id, 'rejected', session.email, adminNote);
    if (!reviewed) {
      res.status(409).json({ error: 'Change request not found or already reviewed.' });
      return;
    }

    const summaryBase = buildAuditSummary('REQUEST_REJECTED', reviewed.employeeName, reviewed.changes);
    const summary = adminNote ? `${summaryBase} Reason: "${adminNote}"` : summaryBase;
    const auditLog = await recordAuditLog({
      action: 'REQUEST_REJECTED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: reviewed.employeeId,
      targetEmployeeCode: reviewed.employeeCode,
      targetEmployeeName: reviewed.employeeName,
      summary,
      changes: reviewed.changes,
    });

    res.json({ request: reviewed, auditLog });
  } catch (error) {
    handleError(res, error, 'Unable to reject change request.', 'POST /api/change-requests/:id/reject');
  }
});

// Delete employee (Admin only — records diff & returns EmailJS notification payload)
app.delete('/api/employees/:id', requireSession, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const session = req.session!;
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid employee ID.' });
      return;
    }

    const existing = await getEmployeeById(id);
    if (!existing) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const deleted = await deleteEmployeeRecord(id);
    if (!deleted) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }

    const beforeDto = toEmployeeDto(existing);
    const changes = computeEmployeeChanges(beforeDto, null, 'DELETED');
    const summary = buildAuditSummary('DELETED', beforeDto.fullName, changes);
    const auditLog = await recordAuditLog({
      action: 'DELETED',
      actorRole: session.role,
      actorName: session.name,
      actorEmail: session.email,
      targetEmployeeId: beforeDto.id,
      targetEmployeeCode: beforeDto.employeeCode,
      targetEmployeeName: beforeDto.fullName,
      summary,
      changes,
    });

    res.json({ deleted: true, id, auditLog });
  } catch (error) {
    handleError(res, error, 'Failed to delete employee.', 'DELETE /api/employees/:id');
  }
});

// Keep legacy unused symbol check happy if needed
void verifySessionToken;

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\nEmployee Directory server is running:`);
    console.log(`  Local:   http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const entries of Object.values(nets)) {
      for (const net of entries ?? []) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`  Network: http://${net.address}:${PORT}  (same Wi-Fi)`);
        }
      }
    }
    console.log(
      `  Any device (HTTPS): Forward port ${PORT} in VS Code -> Ports tab -> set Visibility to Public\n`,
    );
  });
}

if (!process.env['VERCEL']) {
  void startServer();
}

export default app;

