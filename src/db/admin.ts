import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { adminSettings } from './schema.ts';
import {
  hashPasscode,
  verifyEmailMatch,
  verifyEnvPasscode,
  verifyPasscodeHash,
} from '../lib/admin-passcode.ts';

const ADMIN_PASSCODE_KEY = 'directory_admin_password';
export const DEFAULT_ADMIN_EMAIL = 'akrinkesh@gmail.com';

function getEnvOverridePasscode(): string {
  return process.env['DIRECTORY_ADMIN_PASSWORD']?.trim() || '';
}

function getEnvOverrideEmail(): string {
  return process.env['DIRECTORY_ADMIN_EMAIL']?.trim().toLowerCase() || '';
}

export async function getAdminAccountRow() {
  const rows = await db
    .select()
    .from(adminSettings)
    .where(eq(adminSettings.settingKey, ADMIN_PASSCODE_KEY))
    .limit(1);
  return rows[0] ?? null;
}

export async function getAdminPasscodeStatus(): Promise<{
  configured: boolean;
  usesEnvOverride: boolean;
  usesEnvEmailOverride: boolean;
}> {
  const envPass = getEnvOverridePasscode();
  const envEmail = getEnvOverrideEmail();
  if (envPass) {
    return {
      configured: true,
      usesEnvOverride: true,
      usesEnvEmailOverride: Boolean(envEmail),
    };
  }

  try {
    const row = await getAdminAccountRow();
    return {
      configured: Boolean(row),
      usesEnvOverride: false,
      usesEnvEmailOverride: Boolean(envEmail),
    };
  } catch (error) {
    console.error('Database admin status check failed:', error);
    throw new Error('Unable to check admin account status.', { cause: error });
  }
}

export async function getResolvedAdminEmail(): Promise<string> {
  const envEmail = getEnvOverrideEmail();
  if (envEmail) return envEmail;

  try {
    const row = await getAdminAccountRow();
    if (row?.adminEmail?.trim()) {
      return row.adminEmail.trim().toLowerCase();
    }
  } catch (error) {
    console.error('Database admin email lookup failed:', error);
  }
  return DEFAULT_ADMIN_EMAIL;
}

export async function claimInitialAdminAccount(email: string, passcode: string): Promise<string> {
  const envPass = getEnvOverridePasscode();
  if (envPass) {
    const err = new Error(
      'An administrator password is already configured in server environment secrets.',
    );
    (err as Error & { statusCode?: number }).statusCode = 409;
    throw err;
  }

  const normalizedEmail = (email.trim() || DEFAULT_ADMIN_EMAIL).toLowerCase();
  const hash = hashPasscode(passcode);

  try {
    const inserted = await db
      .insert(adminSettings)
      .values({
        settingKey: ADMIN_PASSCODE_KEY,
        passwordHash: hash,
        adminEmail: normalizedEmail,
      })
      .onConflictDoNothing()
      .returning({ id: adminSettings.id, adminEmail: adminSettings.adminEmail });

    if (inserted.length === 0) {
      const err = new Error('An administrator account has already been set up.');
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }

    return inserted[0].adminEmail;
  } catch (error: unknown) {
    if (error instanceof Error && 'statusCode' in error) {
      throw error;
    }
    console.error('Database claim admin account failed:', error);
    throw new Error('Unable to save administrator account.', { cause: error });
  }
}

export async function claimInitialAdminPasscode(passcode: string): Promise<void> {
  await claimInitialAdminAccount(DEFAULT_ADMIN_EMAIL, passcode);
}

export async function verifyAdminPasscode(passcode: string): Promise<boolean> {
  const envPass = getEnvOverridePasscode();
  if (envPass) {
    return verifyEnvPasscode(passcode, envPass);
  }

  try {
    const row = await getAdminAccountRow();
    if (!row) {
      return false;
    }
    return verifyPasscodeHash(passcode, row.passwordHash);
  } catch (error) {
    console.error('Database verify admin password failed:', error);
    throw new Error('Unable to verify administrator password.', { cause: error });
  }
}

export async function verifyAdminCredentials(
  email: string,
  passcode: string,
): Promise<{ valid: boolean; adminEmail: string }> {
  const expectedEmail = await getResolvedAdminEmail();
  const emailValid = verifyEmailMatch(email, expectedEmail);
  const passwordValid = await verifyAdminPasscode(passcode);
  return {
    valid: emailValid && passwordValid,
    adminEmail: expectedEmail,
  };
}

export async function updateAdminCredentials(input: {
  currentPassword: string;
  newEmail?: string;
  newPassword?: string;
}): Promise<{ adminEmail: string }> {
  const envPass = getEnvOverridePasscode();
  const envEmail = getEnvOverrideEmail();

  const valid = await verifyAdminPasscode(input.currentPassword);
  if (!valid) {
    const err = new Error('Current admin password is incorrect.');
    (err as Error & { statusCode?: number }).statusCode = 401;
    throw err;
  }

  const targetEmail = input.newEmail?.trim().toLowerCase() || '';
  const targetPassword = input.newPassword?.trim() || '';

  if (targetPassword && envPass) {
    const err = new Error(
      'Password is managed by DIRECTORY_ADMIN_PASSWORD in server secrets and cannot be changed here.',
    );
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  if (targetEmail && envEmail) {
    const err = new Error(
      'Admin email is managed by DIRECTORY_ADMIN_EMAIL in server secrets and cannot be changed here.',
    );
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const existing = await getAdminAccountRow();
  const nextEmail = targetEmail || existing?.adminEmail || envEmail || DEFAULT_ADMIN_EMAIL;

  try {
    if (!existing) {
      // Env-override password mode: persist admin email record with a non-used placeholder hash marker
      await db.insert(adminSettings).values({
        settingKey: ADMIN_PASSCODE_KEY,
        passwordHash: hashPasscode(`env-managed:${Date.now()}:${Math.random()}`),
        adminEmail: nextEmail,
      });
    } else {
      await db
        .update(adminSettings)
        .set({
          adminEmail: nextEmail,
          ...(targetPassword ? { passwordHash: hashPasscode(targetPassword) } : {}),
          updatedAt: new Date(),
        })
        .where(eq(adminSettings.settingKey, ADMIN_PASSCODE_KEY));
    }

    return { adminEmail: nextEmail };
  } catch (error) {
    console.error('Database update admin credentials failed:', error);
    throw new Error('Unable to update administrator credentials.', { cause: error });
  }
}

export async function updateAdminPasscode(
  currentPasscode: string,
  newPasscode: string,
): Promise<void> {
  await updateAdminCredentials({
    currentPassword: currentPasscode,
    newPassword: newPasscode,
  });
}
