import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminSettings = pgTable('admin_settings', {
  id: serial('id').primaryKey(),
  settingKey: text('setting_key').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  adminEmail: text('admin_email').notNull().default('akrinkesh@gmail.com'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const employeeAccounts = pgTable('employee_accounts', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  department: text('department').notNull().default('Engineering'),
  passwordHash: text('password_hash').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notificationSettings = pgTable('notification_settings', {
  id: serial('id').primaryKey(),
  settingKey: text('setting_key').notNull().unique(),
  adminEmail: text('admin_email').notNull().default('akrinkesh@gmail.com'),
  emailjsServiceId: text('emailjs_service_id').notNull().default(''),
  emailjsTemplateId: text('emailjs_template_id').notNull().default(''),
  emailjsPublicKey: text('emailjs_public_key').notNull().default(''),
  enabled: boolean('enabled').notNull().default(true),
  notifyOnAdd: boolean('notify_on_add').notNull().default(true),
  notifyOnUpdate: boolean('notify_on_update').notNull().default(true),
  notifyOnDelete: boolean('notify_on_delete').notNull().default(true),
  notifyOnLogin: boolean('notify_on_login').notNull().default(true),
  notifyOnRequest: boolean('notify_on_request').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  action: text('action').notNull(), // 'ADDED' | 'UPDATED' | 'DELETED' | 'LOGIN' | 'CHANGE_REQUEST' | 'REQUEST_APPROVED' | 'REQUEST_REJECTED'
  actorRole: text('actor_role').notNull(), // 'admin' | 'employee'
  actorName: text('actor_name').notNull(),
  actorEmail: text('actor_email').notNull(),
  targetEmployeeId: integer('target_employee_id'),
  targetEmployeeCode: text('target_employee_code').notNull().default(''),
  targetEmployeeName: text('target_employee_name').notNull(),
  summary: text('summary').notNull(),
  changesJson: text('changes_json').notNull().default('[]'),
  emailStatus: text('email_status').notNull().default('pending'), // 'sent' | 'skipped' | 'failed' | 'pending'
  emailError: text('email_error').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const changeRequests = pgTable('change_requests', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').notNull(),
  employeeCode: text('employee_code').notNull(),
  employeeName: text('employee_name').notNull(),
  employeeEmail: text('employee_email').notNull(),
  requestedByEmail: text('requested_by_email').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  reason: text('reason').notNull().default(''),
  proposedJson: text('proposed_json').notNull(),
  changesJson: text('changes_json').notNull().default('[]'),
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  adminNote: text('admin_note').notNull().default(''),
  reviewedByEmail: text('reviewed_by_email').notNull().default(''),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  employeeCode: text('employee_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  jobTitle: text('job_title').notNull(),
  department: text('department').notNull(),
  location: text('location').notNull(),
  employmentStatus: text('employment_status').notNull().default('Active'),
  managerName: text('manager_name').notNull().default(''),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  avatarUrl: text('avatar_url').notNull().default(''),
  bio: text('bio').notNull().default(''),
  skills: text('skills').notNull().default(''), // Comma-separated skills
  createdByUid: text('created_by_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type EmployeeRecord = typeof employees.$inferSelect;
export type NewEmployeeRecord = typeof employees.$inferInsert;
export type EmployeeAccountRecord = typeof employeeAccounts.$inferSelect;
export type AuditLogRecord = typeof auditLogs.$inferSelect;
export type ChangeRequestRecord = typeof changeRequests.$inferSelect;
export type NotificationSettingsRecord = typeof notificationSettings.$inferSelect;
