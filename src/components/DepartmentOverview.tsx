import { ArrowRight } from 'lucide-react';
import type { DirectoryStats, Employee } from '../utils/directory';
import { getDepartmentStyle } from '../utils/departmentTheme';

interface DepartmentOverviewProps {
  stats: DirectoryStats;
  employees: Employee[];
  onFilterByDepartment: (department: string) => void;
}

const LOCATION_BAR_COLORS = [
  'bg-teal-600',
  'bg-indigo-600',
  'bg-blue-600',
  'bg-violet-600',
  'bg-emerald-600',
  'bg-amber-600',
];

export function DepartmentOverview({
  stats,
  employees,
  onFilterByDepartment,
}: DepartmentOverviewProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section className="bg-white border border-slate-200 border-t-[3px] border-t-indigo-500 rounded-xl p-6">
        <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">Headcount by Department</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click a department to filter the employee directory.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-indigo-700 font-semibold">
            {stats.total} total
          </span>
        </div>

        <div className="divide-y divide-slate-100 mt-2">
          {stats.departmentBreakdown.map((dept) => {
            const pct = stats.total > 0 ? Math.round((dept.count / stats.total) * 100) : 0;
            const deptStyle = getDepartmentStyle(dept.name);
            const deptMembers = employees
              .filter((e) => e.department === dept.name)
              .slice(0, 3)
              .map((e) => e.fullName)
              .join(', ');

            return (
              <div key={dept.name} className="py-3.5">
                <div className="flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onFilterByDepartment(dept.name)}
                    className={`inline-flex items-center gap-2 text-sm font-semibold ${deptStyle.text} hover:underline transition-colors`}
                  >
                    <span>{dept.name}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <div className="text-xs text-slate-600 font-mono tabular-nums">
                    {dept.count} ({pct}%)
                  </div>
                </div>
                <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${deptStyle.bar} rounded-full`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {deptMembers && (
                  <p className="mt-1.5 text-xs text-slate-500 truncate">{deptMembers}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-white border border-slate-200 border-t-[3px] border-t-teal-500 rounded-xl p-6">
        <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">Office Locations</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution across regional offices and remote hubs.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-teal-700 font-semibold">
            {stats.locationsCount} hubs
          </span>
        </div>

        <div className="divide-y divide-slate-100 mt-2">
          {stats.locationBreakdown.map((loc, idx) => {
            const pct = stats.total > 0 ? Math.round((loc.count / stats.total) * 100) : 0;
            const barColor = LOCATION_BAR_COLORS[idx % LOCATION_BAR_COLORS.length];
            return (
              <div key={loc.name} className="py-3.5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium text-slate-900">{loc.name}</span>
                  <span className="text-xs text-slate-600 font-mono tabular-nums">
                    {loc.count} {loc.count === 1 ? 'person' : 'people'} ({pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${barColor} rounded-full`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
