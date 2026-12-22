import { useEffect, useState, type FormEvent } from 'react';
import { MailCheck, X } from 'lucide-react';
import {
  DEPARTMENTS,
  EMPLOYMENT_STATUSES,
  validateEmployeeInput,
  type Employee,
  type EmployeeInput,
} from '../utils/directory';
import { PhotoCaptureField } from './PhotoCaptureField';

interface EmployeeFormModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit' | 'request';
  editingEmployee: Employee | null;
  soundEnabled: boolean;
  onClose: () => void;
  onSave: (input: EmployeeInput, employeeId?: number, reason?: string) => Promise<void>;
}

const EMPTY_FORM: EmployeeInput = {
  fullName: '',
  email: '',
  phone: '',
  jobTitle: '',
  department: 'Engineering',
  location: '',
  employmentStatus: 'Active',
  managerName: '',
  startDate: new Date().toISOString().slice(0, 10),
  avatarUrl: '',
  skills: '',
  bio: '',
};

export function EmployeeFormModal({
  isOpen,
  mode,
  editingEmployee,
  soundEnabled,
  onClose,
  onSave,
}: EmployeeFormModalProps) {
  const isRequestMode = mode === 'request';
  const [form, setForm] = useState<EmployeeInput>(EMPTY_FORM);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEmployee) {
      setForm({
        fullName: editingEmployee.fullName,
        email: editingEmployee.email,
        phone: editingEmployee.phone,
        jobTitle: editingEmployee.jobTitle,
        department: editingEmployee.department,
        location: editingEmployee.location,
        employmentStatus: editingEmployee.employmentStatus,
        managerName: editingEmployee.managerName,
        startDate: editingEmployee.startDate,
        avatarUrl: editingEmployee.avatarUrl,
        skills: editingEmployee.skills,
        bio: editingEmployee.bio,
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        startDate: new Date().toISOString().slice(0, 10),
      });
    }
    setReason('');
    setErrors({});
    setSubmitError('');
    setSubmitting(false);
  }, [isOpen, editingEmployee]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateField = (field: keyof EmployeeInput, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const validationErrors = validateEmployeeInput(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSave(form, editingEmployee?.id, isRequestMode ? reason.trim() : undefined);
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save employee.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="employee-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl bg-white border border-slate-200 rounded-xl overflow-hidden max-h-[90vh] flex flex-col shadow-xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500" />
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="employee-modal-title" className="text-lg font-bold text-slate-900">
            {isRequestMode
              ? 'Request Changes to Your Profile'
              : editingEmployee
                ? `Edit ${editingEmployee.fullName}`
                : 'Add New Employee'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close employee modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-4">
            {submitError && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-700"
              >
                {submitError}
              </div>
            )}

            <PhotoCaptureField
              fullName={form.fullName}
              department={form.department}
              avatarUrl={form.avatarUrl ?? ''}
              soundEnabled={soundEnabled}
              error={errors.avatarUrl}
              onChange={(nextAvatarUrl) => updateField('avatarUrl', nextAvatarUrl)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="emp-fullname" className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="emp-fullname"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder="e.g. Jordan Vance"
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm focus:outline-none focus:border-indigo-600"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-rose-600">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Corporate Email
                </label>
                <input
                  id="emp-email"
                  type="email"
                  disabled={isRequestMode}
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="jordan.vance@meridian.io"
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:border-indigo-600"
                />
                {isRequestMode && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Email is locked to your account. Ask an admin if it needs updating.
                  </p>
                )}
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="emp-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+1 (415) 555-0190"
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm font-mono tabular-nums focus:outline-none focus:border-indigo-600"
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Job Title
                </label>
                <input
                  id="emp-title"
                  type="text"
                  value={form.jobTitle}
                  onChange={(e) => updateField('jobTitle', e.target.value)}
                  placeholder="Senior Software Engineer"
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm focus:outline-none focus:border-indigo-600"
                />
                {errors.jobTitle && (
                  <p className="mt-1 text-xs text-rose-600">{errors.jobTitle}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-department" className="block text-xs font-medium text-slate-700 mb-1">
                  Department
                </label>
                <select
                  id="emp-department"
                  value={form.department}
                  onChange={(e) => updateField('department', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:border-indigo-600"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
                {errors.department && (
                  <p className="mt-1 text-xs text-rose-600">{errors.department}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-status" className="block text-xs font-medium text-slate-700 mb-1">
                  Employment Status
                </label>
                <select
                  id="emp-status"
                  value={form.employmentStatus}
                  onChange={(e) => updateField('employmentStatus', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm bg-white focus:outline-none focus:border-indigo-600"
                >
                  {EMPLOYMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {errors.employmentStatus && (
                  <p className="mt-1 text-xs text-rose-600">{errors.employmentStatus}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-location" className="block text-xs font-medium text-slate-700 mb-1">
                  Location
                </label>
                <input
                  id="emp-location"
                  type="text"
                  value={form.location}
                  onChange={(e) => updateField('location', e.target.value)}
                  placeholder="San Francisco, CA"
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm focus:outline-none focus:border-indigo-600"
                />
                {errors.location && (
                  <p className="mt-1 text-xs text-rose-600">{errors.location}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-start-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Start Date
                </label>
                <input
                  id="emp-start-date"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => updateField('startDate', e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm font-mono tabular-nums focus:outline-none focus:border-indigo-600"
                />
                {errors.startDate && (
                  <p className="mt-1 text-xs text-rose-600">{errors.startDate}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-manager" className="block text-xs font-medium text-slate-700 mb-1">
                  Reporting Manager
                </label>
                <input
                  id="emp-manager"
                  type="text"
                  value={form.managerName ?? ''}
                  onChange={(e) => updateField('managerName', e.target.value)}
                  placeholder="Elena Rostova"
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label htmlFor="emp-skills" className="block text-xs font-medium text-slate-700 mb-1">
                  Skills (comma-separated)
                </label>
                <input
                  id="emp-skills"
                  type="text"
                  value={form.skills ?? ''}
                  onChange={(e) => updateField('skills', e.target.value)}
                  placeholder="TypeScript, PostgreSQL, React"
                  className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="emp-bio" className="block text-xs font-medium text-slate-700 mb-1">
                Role Summary
              </label>
              <textarea
                id="emp-bio"
                rows={2}
                value={form.bio ?? ''}
                onChange={(e) => updateField('bio', e.target.value)}
                placeholder="Brief overview of responsibilities and team focus..."
                className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm focus:outline-none focus:border-indigo-600 resize-none"
              />
            </div>

            {isRequestMode && (
              <div>
                <label htmlFor="emp-request-reason" className="block text-xs font-medium text-slate-700 mb-1">
                  Note for Administrator (optional)
                </label>
                <textarea
                  id="emp-request-reason"
                  rows={2}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Briefly explain why you are requesting this change..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-sm focus:outline-none focus:border-indigo-600 resize-none"
                />
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
              <MailCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
              <span>
                {isRequestMode
                  ? 'Submitting sends your proposed changes to the administrator for approval via EmailJS. No details update until approved.'
                  : 'Saving records this change in the admin activity log and sends an alert email via EmailJS.'}
              </span>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors"
            >
              {submitting
                ? isRequestMode
                  ? 'Submitting...'
                  : 'Saving...'
                : isRequestMode
                  ? 'Send Request to Admin'
                  : editingEmployee
                    ? 'Save Changes'
                    : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
