import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, Search, Ticket } from 'lucide-react';
import { apiGet } from '../lib/api';
import { classifyStatusText } from '../lib/waitlist';
import { PNRData } from '../types';

export const PnrWaitlistPanel: React.FC = () => {
  const [pnr, setPnr] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PNRData | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = pnr.replace(/\D/g, '');
    if (digits.length !== 10) {
      setError('Please enter a valid 10-digit PNR number.');
      return;
    }
    setLoading(true);
    setError(null);
    setData(null);

    try {
      const res = await apiGet<PNRData>(`/api/rail/pnr/${digits}`);
      if (!res.success || !res.data) {
        setError(res.error || 'Could not retrieve PNR status right now.');
      } else {
        setData(res.data);
      }
    } catch {
      setError('Unable to reach live PNR status service.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: PNR Lookup & Results */}
      <div className="space-y-5 lg:col-span-8">
        <form
          onSubmit={handleCheck}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="text-base font-bold text-slate-900">10-Digit PNR Status & Waitlist Check</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Check live booking vs. current status, chart preparation, and decoded waitlist guidance.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Ticket className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                maxLength={10}
                value={pnr}
                onChange={(e) => setPnr(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 10-digit PNR (e.g. 5827194603)"
                className="font-mono-code w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#173a5c] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Check PNR
            </button>
          </div>
        </form>

        {error && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
            <AlertCircle className="h-4.5 w-4.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {data && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-code rounded-lg bg-[#0F2942] px-2.5 py-0.5 text-xs font-bold text-white">
                    PNR {data.pnr}
                  </span>
                  {data.chart?.status && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        data.chart.status.toLowerCase().includes('prepared') &&
                        !data.chart.status.toLowerCase().includes('not')
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {data.chart.status}
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-lg font-bold text-slate-900">
                  {data.train?.number} — {data.train?.name}
                </h3>
                <p className="text-xs text-slate-600">
                  {data.journey?.source?.name} ({data.journey?.source?.code}) →{' '}
                  {data.journey?.destination?.name} ({data.journey?.destination?.code})
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
                <div>
                  <div className="text-slate-400">Class</div>
                  <div className="font-mono-code font-bold text-slate-900">
                    {data.journey?.class || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Quota</div>
                  <div className="font-mono-code font-bold text-slate-900">
                    {data.journey?.quota || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Fare</div>
                  <div className="font-mono-code font-bold text-slate-900">
                    {data.booking?.fare ? `₹${data.booking.fare}` : '—'}
                  </div>
                </div>
              </div>
            </div>

            {data.journey?.dateOfJourney && (
              <div className="flex flex-wrap gap-6 text-xs text-slate-600">
                <span>
                  <strong className="text-slate-800">Departure:</strong> {data.journey.dateOfJourney}
                </span>
                {data.journey.arrivalDate && (
                  <span>
                    <strong className="text-slate-800">Arrival:</strong> {data.journey.arrivalDate}
                  </span>
                )}
                {data.journey.boardingPoint?.code && (
                  <span>
                    <strong className="text-slate-800">Boarding:</strong>{' '}
                    {data.journey.boardingPoint.name} ({data.journey.boardingPoint.code})
                  </span>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Passenger Status
              </h4>
              {(data.passengers || []).map((p, idx) => {
                const currentText = p.current?.details || p.current?.status || '';
                const decoded = classifyStatusText(currentText);
                return (
                  <div
                    key={idx}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        {p.serialNumber || `Passenger ${idx + 1}`}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-slate-500">
                          Booking:{' '}
                          <strong className="font-mono-code text-slate-700">
                            {p.booking?.details || p.booking?.status || '—'}
                          </strong>
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="text-slate-500">
                          Current:{' '}
                          <strong className="font-mono-code text-slate-900">
                            {currentText || '—'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                          decoded.tone === 'emerald'
                            ? 'bg-emerald-100 text-emerald-800'
                            : decoded.tone === 'amber'
                              ? 'bg-amber-100 text-amber-800'
                              : decoded.tone === 'orange'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {decoded.code} ({decoded.likelihood})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right: Waitlist Guidance Reference */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">Understanding Indian Railways Waitlists</h3>
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="font-mono-code font-bold text-emerald-900">GNWL — General Waitlist</div>
              <p className="mt-1 text-emerald-800">
                Issued for passengers starting near the train&apos;s origin and traveling toward the destination.
                Highest chance of confirmation.
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="font-mono-code font-bold text-amber-900">
                RLWL — Remote Location Waitlist
              </div>
              <p className="mt-1 text-amber-800">
                Issued at intermediate stations. Moderate to lower chance; depends on cancellations from that
                specific intermediate quota.
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
              <div className="font-mono-code font-bold text-rose-900">PQWL — Pooled Quota Waitlist</div>
              <p className="mt-1 text-rose-800">
                Shared across several smaller intermediate stations. Lowest chance of confirmation.
              </p>
            </div>
            <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3">
              <div className="font-mono-code font-bold text-orange-900">
                TQWL / CKWL — Tatkal Waitlist
              </div>
              <p className="mt-1 text-orange-800">
                Clears only if other Tatkal ticket holders cancel. Does not benefit from General quota
                cancellations.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>
              Remember: Waitlist trends are estimates, not guarantees. For last-minute travel, check IRCTC
              current/post-charting vacant berths.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
