// app/(crm)/loading.tsx
// Immediate skeleton feedback during CRM route transitions.

export default function CrmLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Page Header Skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 pb-5">
        <div className="space-y-2">
          <div className="h-4 w-36 rounded-lg bg-slate-200" />
          <div className="h-7 w-64 rounded-xl bg-slate-200" />
          <div className="h-3.5 w-80 rounded-lg bg-slate-100" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-xl bg-slate-200" />
          <div className="h-9 w-24 rounded-xl bg-slate-100" />
        </div>
      </div>

      {/* 4 KPI Shimmer Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded-lg bg-slate-200" />
              <div className="h-8 w-8 rounded-xl bg-slate-100" />
            </div>
            <div className="h-7 w-20 rounded-xl bg-slate-200" />
            <div className="h-3 w-32 rounded-lg bg-slate-100" />
          </div>
        ))}
      </div>

      {/* Main Content / Table Shimmer Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="h-5 w-48 rounded-lg bg-slate-200" />
          <div className="h-8 w-36 rounded-xl bg-slate-100" />
        </div>
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 border-b border-slate-50 pb-3 last:border-0 last:pb-0"
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-slate-200" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-40 rounded-lg bg-slate-200" />
                  <div className="h-3 w-28 rounded-lg bg-slate-100" />
                </div>
              </div>
              <div className="h-6 w-20 rounded-lg bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
