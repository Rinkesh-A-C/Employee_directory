import { ClipboardList, Code2, Plus, ShieldCheck } from 'lucide-react';

export type ActiveTab = 'directory' | 'departments' | 'requests' | 'admin';

interface TopBarProps {
  activeTab: ActiveTab;
  isAdmin: boolean;
  pendingRequestCount?: number;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenPhpBundle: () => void;
  onAddEmployee: () => void;
}

export function TopBar({
  activeTab,
  isAdmin,
  pendingRequestCount = 0,
  onSelectTab,
  onOpenPhpBundle,
  onAddEmployee,
}: TopBarProps) {
  return (
    <header className="md:sticky md:top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <a
          href="#directory"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('directory');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 rounded"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Meridian Directory
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectTab('directory')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
              activeTab === 'directory'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Directory
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('departments')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
              activeTab === 'departments'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Departments
          </button>
          {!isAdmin && (
            <button
              type="button"
              onClick={() => onSelectTab('requests')}
              className={`inline-flex items-center gap-1.5 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                activeTab === 'requests'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-indigo-700 hover:border-indigo-300'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
              <span>My Requests</span>
              {pendingRequestCount > 0 && (
                <span className="ml-0.5 text-[11px] font-bold text-amber-700 bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded-full leading-none">
                  {pendingRequestCount}
                </span>
              )}
            </button>
          )}
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onSelectTab('admin')}
                className={`inline-flex items-center gap-1.5 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  activeTab === 'admin'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-600 hover:text-indigo-700 hover:border-indigo-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Admin Console</span>
                {pendingRequestCount > 0 && (
                  <span className="ml-0.5 text-[11px] font-bold text-amber-700 bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded-full leading-none">
                    {pendingRequestCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenPhpBundle}
                className="inline-flex items-center gap-1.5 py-1 border-b-2 border-transparent text-slate-600 hover:text-indigo-700 hover:border-indigo-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                <span>PHP &amp; MySQL</span>
              </button>
            </>
          )}
        </nav>

        <div className="flex items-center shrink-0">
          {isAdmin ? (
            <button
              type="button"
              onClick={onAddEmployee}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Employee</span>
            </button>
          ) : (
            <span className="hidden sm:inline-flex items-center text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg whitespace-nowrap">
              Employee Access · View Only
            </span>
          )}
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 px-4 pb-2.5 overflow-x-auto text-sm font-medium border-t border-slate-100 pt-2"
      >
        <button
          type="button"
          onClick={() => onSelectTab('directory')}
          className={`whitespace-nowrap shrink-0 ${
            activeTab === 'directory' ? 'text-indigo-700 font-semibold' : 'text-slate-600'
          }`}
        >
          Directory
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('departments')}
          className={`whitespace-nowrap shrink-0 ${
            activeTab === 'departments' ? 'text-indigo-700 font-semibold' : 'text-slate-600'
          }`}
        >
          Departments
        </button>
        {!isAdmin && (
          <button
            type="button"
            onClick={() => onSelectTab('requests')}
            className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              activeTab === 'requests' ? 'text-indigo-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
            <span>My Requests{pendingRequestCount > 0 ? ` (${pendingRequestCount})` : ''}</span>
          </button>
        )}
        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => onSelectTab('admin')}
              className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                activeTab === 'admin' ? 'text-indigo-700 font-semibold' : 'text-slate-600'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span>Admin Console{pendingRequestCount > 0 ? ` (${pendingRequestCount})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPhpBundle}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-slate-600"
            >
              <Code2 className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
              <span>PHP &amp; MySQL</span>
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
