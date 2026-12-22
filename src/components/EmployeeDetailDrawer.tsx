import { useEffect, useState } from 'react';
import {
  Calendar,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { Employee } from '../utils/directory';
import { getDepartmentStyle } from '../utils/departmentTheme';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeDetailDrawerProps {
  employee: Employee | null;
  isAdmin: boolean;
  currentUserEmail: string;
  onClose: () => void;
  onEdit: (employee: Employee) => void;
  onRequestEdit: (employee: Employee) => void;
  onDelete: (employee: Employee) => Promise<void>;
}

export function EmployeeDetailDrawer({
  employee,
  isAdmin,
  currentUserEmail,
  onClose,
  onEdit,
  onRequestEdit,
  onDelete,
}: EmployeeDetailDrawerProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setConfirmingDelete(false);
    setDeleteError('');
    setDeleting(false);
  }, [employee?.id]);

  useEffect(() => {
    if (!employee) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [employee, onClose]);

  if (!employee) return null;

  const deptStyle = getDepartmentStyle(employee.department);
  const statusColor =
    employee.employmentStatus === 'Active'
      ? 'text-emerald-700'
      : employee.employmentStatus === 'Remote'
        ? 'text-blue-700'
        : 'text-amber-700';

  const skillList = employee.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await onDelete(employee);
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete employee.');
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-employee-name"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col overflow-y-auto">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500 shrink-0" />
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="text-xs font-mono tabular-nums text-slate-500">
            {employee.employeeCode} ·{' '}
            <span className={`font-sans font-semibold ${deptStyle.text}`}>
              {employee.department}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile drawer"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          <div className="flex items-start gap-4">
            <EmployeeAvatar
              name={employee.fullName}
              department={employee.department}
              avatarUrl={employee.avatarUrl}
              size="lg"
            />
            <div className="min-w-0">
              <h2
                id="drawer-employee-name"
                className="text-xl font-bold text-slate-900 leading-tight"
              >
                {employee.fullName}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">{employee.jobTitle}</p>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <span className={`font-semibold ${statusColor}`}>
                  {employee.employmentStatus}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-500">{employee.location}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-3.5 text-sm">
            <h3 className="text-xs font-semibold text-slate-500">Contact &amp; Organization</h3>

            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-indigo-500 shrink-0" aria-hidden="true" />
              <a
                href={`mailto:${employee.email}`}
                className="text-indigo-700 hover:underline truncate"
              >
                {employee.email}
              </a>
            </div>

            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />
              <a
                href={`tel:${employee.phone}`}
                className="text-slate-700 hover:text-slate-900 font-mono tabular-nums"
              >
                {employee.phone}
              </a>
            </div>

            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />
              <span className="text-slate-700">{employee.location}</span>
            </div>

            <div className="flex items-center gap-3">
              <UserCheck className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
              <span className="text-slate-700">
                Reports to{' '}
                <strong className="font-medium text-slate-900">
                  {employee.managerName || 'Executive Team'}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <span className="text-slate-700">
                Start date:{' '}
                <span className="font-mono tabular-nums text-slate-900">
                  {employee.startDate}
                </span>
              </span>
            </div>
          </div>

          {employee.bio && (
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">Role Summary</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{employee.bio}</p>
            </div>
          )}

          {skillList.length > 0 && (
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">Core Skills</h3>
              <p className="text-sm text-slate-800 leading-relaxed">
                {skillList.join(' · ')}
              </p>
            </div>
          )}

          {deleteError && (
            <div
              role="alert"
              className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-700"
            >
              {deleteError}
            </div>
          )}
        </div>

        <div className="p-5 border-t border-slate-200 bg-slate-50">
          {confirmingDelete ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-700">
                Remove <strong>{employee.fullName}</strong> from the directory? This cannot be undone and will alert the admin via email.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDeleteConfirm}
                  disabled={deleting}
                  className="flex-1 py-2 px-3 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-md transition-colors"
                >
                  {deleting ? 'Removing...' : 'Confirm Remove'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={deleting}
                  className="py-2 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : isAdmin ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onEdit(employee)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit Profile &amp; Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                aria-label={`Remove ${employee.fullName}`}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 text-sm font-medium text-rose-700 bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 rounded-md transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          ) : employee.email.trim().toLowerCase() === currentUserEmail.trim().toLowerCase() ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onRequestEdit(employee)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Request Edit from Admin</span>
              </button>
              <p className="text-[11px] text-slate-600 text-center">
                Changes to your profile require administrator approval before taking effect.
              </p>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 text-xs text-slate-600 py-1.5 px-3 bg-white border border-slate-200 rounded-md">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>View only — only the administrator can modify other employees.</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
