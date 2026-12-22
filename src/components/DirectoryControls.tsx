import { Download, LayoutGrid, List, Search, X } from 'lucide-react';
import { DEPARTMENTS, EMPLOYMENT_STATUSES } from '../utils/directory';
import { getDepartmentStyle } from '../utils/departmentTheme';

export type ViewMode = 'table' | 'grid';

interface DirectoryControlsProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedDepartment: string;
  onSelectDepartment: (dept: string) => void;
  selectedStatus: string;
  onSelectStatus: (status: string) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  onExportCsv: () => void;
  resultCount: number;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

export function DirectoryControls({
  searchQuery,
  onSearchChange,
  selectedDepartment,
  onSelectDepartment,
  selectedStatus,
  onSelectStatus,
  viewMode,
  onChangeViewMode,
  onExportCsv,
  resultCount,
  hasActiveFilters,
  onClearFilters,
}: DirectoryControlsProps) {
  const departmentTabs = ['All', ...DEPARTMENTS];

  return (
    <section aria-label="Search and filter controls" className="space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <label htmlFor="employee-search" className="sr-only">
            Search employees by name, role, email, ID, skill, or location
          </label>
          <Search
            className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="employee-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by name, title, email, employee ID, skill, or location..."
            className="w-full h-10 pl-10 pr-9 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search query"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <label htmlFor="status-filter" className="sr-only">
              Filter by employment status
            </label>
            <select
              id="status-filter"
              value={selectedStatus}
              onChange={(e) => onSelectStatus(e.target.value)}
              className="h-10 px-3 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15"
            >
              <option value="All">All Statuses</option>
              {EMPLOYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Directory layout"
            className="inline-flex items-center p-1 bg-indigo-50/70 border border-indigo-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode('table')}
              aria-pressed={viewMode === 'table'}
              aria-label="Table view"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'table'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              aria-label="Cards view"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cards</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={resultCount === 0}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 bg-white border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter by department"
          className="flex flex-wrap items-center gap-1.5"
        >
          {departmentTabs.map((dept) => {
            const active = selectedDepartment === dept;
            const deptStyle = getDepartmentStyle(dept);
            const activeClasses =
              dept === 'All'
                ? 'bg-slate-900 text-white border-slate-900'
                : deptStyle.activeButton;
            const inactiveClasses =
              dept === 'All'
                ? 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                : `bg-white text-slate-700 border-slate-200 ${deptStyle.hoverBorder}`;

            return (
              <button
                key={dept}
                type="button"
                onClick={() => onSelectDepartment(dept)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                  active ? activeClasses : inactiveClasses
                }`}
              >
                {dept === 'All' ? 'All Departments' : dept}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
          <span>
            Showing <strong className="font-semibold text-slate-800">{resultCount}</strong>{' '}
            {resultCount === 1 ? 'employee' : 'employees'}
          </span>
          {hasActiveFilters && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onClearFilters}
                className="text-indigo-700 hover:text-indigo-800 font-medium underline-offset-2 hover:underline"
              >
                Reset filters
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
