import { CheckCircle2, Clock, RefreshCw, Send, XCircle } from 'lucide-react';
import type { ChangeRequestDTO } from '../utils/audit';
import type { Employee } from '../utils/directory';

interface MyRequestsPanelProps {
  ownEmployee: Employee | null;
  requests: ChangeRequestDTO[];
  loading: boolean;
  onRefresh: () => void;
  onRequestEditOwnProfile: (emp: Employee) => void;
}

export function MyRequestsPanel({
  ownEmployee,
  requests,
  loading,
  onRefresh,
  onRequestEditOwnProfile,
}: MyRequestsPanelProps) {
  return (
    <section aria-label="My Profile Change Requests" className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Your Profile &amp; Change Requests</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Only administrators can modify directory records. Submit changes to your own profile here for admin review.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {ownEmployee && (
            <button
              type="button"
              onClick={() => onRequestEditOwnProfile(ownEmployee)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Request Profile Edit</span>
            </button>
          )}
        </div>
      </div>

      {!ownEmployee && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-sm text-amber-900">
          No directory profile is currently linked to your login email. Ask an administrator to add your profile first so you can request edits to it.
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Submitted Requests ({requests.length})
          </h3>
        </div>

        {requests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            You haven&apos;t submitted any profile change requests yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {requests.map((req) => (
              <div key={req.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {req.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          <span>Pending Admin Approval</span>
                        </span>
                      ) : req.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Approved &amp; Applied</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border bg-rose-50 text-rose-700 border-rose-200">
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                          <span>Declined</span>
                        </span>
                      )}
                      <span className="text-xs font-mono text-slate-500">{req.employeeCode}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Submitted {new Date(req.createdAt).toLocaleString()}
                      {req.reviewedAt ? ` · Reviewed ${new Date(req.reviewedAt).toLocaleString()}` : ''}
                    </p>
                    {req.reason && (
                      <p className="text-xs text-slate-700">
                        Your note: <span className="italic">&ldquo;{req.reason}&rdquo;</span>
                      </p>
                    )}
                    {req.adminNote && (
                      <p className="text-xs text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-2.5 py-1.5 inline-block mt-1">
                        Admin note: {req.adminNote}
                      </p>
                    )}
                  </div>
                </div>

                {req.changes.length > 0 && (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Field</th>
                          <th className="py-2 px-3 font-semibold">Current</th>
                          <th className="py-2 px-3 font-semibold">Requested</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {req.changes.map((c, idx) => (
                          <tr key={`${req.id}-${c.field}-${idx}`}>
                            <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                              {c.label}
                            </td>
                            <td className="py-2 px-3 text-slate-500 break-words max-w-[260px]">
                              {c.before}
                            </td>
                            <td className="py-2 px-3 text-slate-900 font-medium break-words max-w-[260px]">
                              {c.after}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
