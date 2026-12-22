import type { DirectoryStats } from '../utils/directory';

interface StatsStripProps {
  stats: DirectoryStats;
  filteredCount: number;
  isFiltered: boolean;
}

export function StatsStrip({ stats, filteredCount, isFiltered }: StatsStripProps) {
  return (
    <section
      aria-label="Directory summary"
      className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="bg-white px-4 sm:px-5 py-4 border-t-[3px] border-t-indigo-500">
        <div className="text-xs font-medium text-slate-500">Total Employees</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-2xl font-bold text-indigo-700 tabular-nums">
            {stats.total}
          </span>
          {isFiltered && (
            <span className="text-xs text-slate-500 tabular-nums">
              · {filteredCount} shown
            </span>
          )}
        </div>
      </div>

      <div className="bg-white px-4 sm:px-5 py-4 border-t-[3px] border-t-emerald-500">
        <div className="text-xs font-medium text-slate-500">Workforce Status</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-2xl font-bold text-emerald-700 tabular-nums">
            {stats.active}
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            Active · {stats.remote} Remote
            {stats.onLeave > 0 ? ` · ${stats.onLeave} Leave` : ''}
          </span>
        </div>
      </div>

      <div className="bg-white px-4 sm:px-5 py-4 border-t-[3px] border-t-violet-500">
        <div className="text-xs font-medium text-slate-500">Departments</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-2xl font-bold text-violet-700 tabular-nums">
            {stats.departmentsCount}
          </span>
          <span className="text-xs text-slate-500">Functional teams</span>
        </div>
      </div>

      <div className="bg-white px-4 sm:px-5 py-4 border-t-[3px] border-t-teal-500">
        <div className="text-xs font-medium text-slate-500">Locations</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-2xl font-bold text-teal-700 tabular-nums">
            {stats.locationsCount}
          </span>
          <span className="text-xs text-slate-500">Office hubs</span>
        </div>
      </div>
    </section>
  );
}
