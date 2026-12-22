import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react';
import type { Employee, SortDirection, SortField } from '../utils/directory';
import { getDepartmentStyle } from '../utils/departmentTheme';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeTableProps {
  employees: Employee[];
  sortBy: SortField;
  sortDir: SortDirection;
  onToggleSort: (field: SortField) => void;
  onSelectEmployee: (employee: Employee) => void;
}

function StatusLabel({ status }: { status: string }) {
  const colorClass =
    status === 'Active'
      ? 'text-emerald-700'
      : status === 'Remote'
        ? 'text-blue-700'
        : 'text-amber-700';

  return <span className={`text-xs font-semibold ${colorClass}`}>{status}</span>;
}

function SortIcon({
  field,
  activeField,
  direction,
}: {
  field: SortField;
  activeField: SortField;
  direction: SortDirection;
}) {
  if (field !== activeField) {
    return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
  ) : (
    <ArrowDown className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
  );
}

export function EmployeeTable({
  employees,
  sortBy,
  sortDir,
  onToggleSort,
  onSelectEmployee,
}: EmployeeTableProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden w-full">
      <div className="overflow-x-auto w-full">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-indigo-50/50 text-xs font-semibold text-slate-700">
              <th scope="col" className="py-3.5 pl-4 sm:pl-5 pr-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('fullName')}
                  className="inline-flex items-center gap-1.5 hover:text-indigo-700 whitespace-nowrap"
                >
                  <span>Employee</span>
                  <SortIcon field="fullName" activeField={sortBy} direction={sortDir} />
                </button>
              </th>
              <th scope="col" className="hidden md:table-cell py-3.5 px-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('department')}
                  className="inline-flex items-center gap-1.5 hover:text-indigo-700 whitespace-nowrap"
                >
                  <span>Role &amp; Department</span>
                  <SortIcon field="department" activeField={sortBy} direction={sortDir} />
                </button>
              </th>
              <th scope="col" className="hidden lg:table-cell py-3.5 px-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('location')}
                  className="inline-flex items-center gap-1.5 hover:text-indigo-700 whitespace-nowrap"
                >
                  <span>Location</span>
                  <SortIcon field="location" activeField={sortBy} direction={sortDir} />
                </button>
              </th>
              <th scope="col" className="hidden md:table-cell py-3.5 px-3 whitespace-nowrap">
                Contact
              </th>
              <th scope="col" className="hidden sm:table-cell py-3.5 px-2 sm:px-3 whitespace-nowrap">
                Status
              </th>
              <th scope="col" className="py-3.5 pl-2 pr-3 sm:pr-5 text-right whitespace-nowrap w-16 sm:w-auto">
                <span className="sr-only">Profile</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {employees.map((emp) => {
              const deptStyle = getDepartmentStyle(emp.department);
              return (
                <tr
                  key={emp.id}
                  className="hover:bg-indigo-50/35 transition-colors group"
                >
                  <td className="py-3.5 pl-3.5 sm:pl-5 pr-2 sm:pr-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <EmployeeAvatar
                        name={emp.fullName}
                        department={emp.department}
                        avatarUrl={emp.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectEmployee(emp)}
                          className="font-semibold text-slate-900 hover:text-indigo-700 text-left truncate block max-w-[180px] sm:max-w-[220px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 rounded"
                        >
                          {emp.fullName}
                        </button>
                        <div className="text-xs text-slate-500 font-mono tabular-nums truncate flex items-center gap-1.5">
                          <span>{emp.employeeCode}</span>
                          <span className="sm:hidden text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="sm:hidden font-sans">
                            <StatusLabel status={emp.employmentStatus} />
                          </span>
                        </div>
                        <div className="md:hidden text-xs text-slate-600 truncate max-w-[195px] sm:max-w-[260px] mt-0.5">
                          {emp.jobTitle} ·{' '}
                          <span className={`font-medium ${deptStyle.text}`}>{emp.department}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="hidden md:table-cell py-3.5 px-3">
                    <div className="text-slate-900 font-medium truncate max-w-[220px]">
                      {emp.jobTitle}
                    </div>
                    <div className={`text-xs font-medium ${deptStyle.text}`}>
                      {emp.department}
                    </div>
                  </td>

                  <td className="hidden lg:table-cell py-3.5 px-3 text-slate-600 whitespace-nowrap">
                    {emp.location}
                  </td>

                  <td className="hidden md:table-cell py-3.5 px-3">
                    <a
                      href={`mailto:${emp.email}`}
                      className="text-slate-700 hover:text-indigo-700 hover:underline block truncate max-w-[220px]"
                    >
                      {emp.email}
                    </a>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {emp.phone}
                    </div>
                  </td>

                  <td className="hidden sm:table-cell py-3.5 px-2 sm:px-3 whitespace-nowrap">
                    <StatusLabel status={emp.employmentStatus} />
                  </td>

                  <td className="py-3.5 pl-2 pr-3 sm:pr-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectEmployee(emp)}
                      aria-label={`View profile for ${emp.fullName}`}
                      className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:text-indigo-900 hover:bg-indigo-50 rounded-md transition-colors"
                    >
                      <span>View</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
