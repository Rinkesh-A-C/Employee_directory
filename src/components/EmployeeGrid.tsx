import { Mail, MapPin, Phone } from 'lucide-react';
import type { Employee } from '../utils/directory';
import { getDepartmentStyle } from '../utils/departmentTheme';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeGridProps {
  employees: Employee[];
  onSelectEmployee: (employee: Employee) => void;
}

export function EmployeeGrid({ employees, onSelectEmployee }: EmployeeGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {employees.map((emp) => {
        const deptStyle = getDepartmentStyle(emp.department);
        const statusColor =
          emp.employmentStatus === 'Active'
            ? 'text-emerald-700'
            : emp.employmentStatus === 'Remote'
              ? 'text-blue-700'
              : 'text-amber-700';

        return (
          <article
            key={emp.id}
            className={`bg-white border border-slate-200 border-t-[3px] ${deptStyle.topBorder} rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors`}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <EmployeeAvatar
                    name={emp.fullName}
                    department={emp.department}
                    avatarUrl={emp.avatarUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 truncate">
                      {emp.fullName}
                    </h3>
                    <p className="text-sm text-slate-600 truncate">{emp.jobTitle}</p>
                  </div>
                </div>
                <span className={`text-xs font-semibold shrink-0 ${statusColor}`}>
                  {emp.employmentStatus}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-2 text-xs">
                <span className={`font-semibold ${deptStyle.text}`}>{emp.department}</span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums text-slate-500">
                  {emp.employeeCode}
                </span>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                  <a
                    href={`mailto:${emp.email}`}
                    className="hover:text-indigo-700 hover:underline truncate"
                  >
                    {emp.email}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-teal-500 shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums">{emp.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" aria-hidden="true" />
                  <span className="truncate">{emp.location}</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onSelectEmployee(emp)}
                aria-label={`View profile for ${emp.fullName}`}
                className="w-full py-2 px-3 text-xs font-medium text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/70 rounded-lg transition-colors"
              >
                View Full Profile
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
