import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Clock,
  IndianRupee,
  Loader2,
  Search,
  Sparkles,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { apiGet } from '../lib/api';
import { classifyStatusText, isoToDDMMYYYY, todayISO } from '../lib/waitlist';
import { TrainAvailabilityData, TrainBetweenItem, TrainDelayData } from '../types';
import { StationInput } from './StationInput';

interface TrainSearchPanelProps {
  onAskAiCompare: (prompt: string) => void;
}

const TRAVEL_CLASSES = ['3A', '2A', '1A', '3E', 'SL', 'CC', 'EC', '2S'];
const QUOTAS = [
  { code: 'GN', label: 'General (GN)' },
  { code: 'TQ', label: 'Tatkal (TQ)' },
  { code: 'LD', label: 'Ladies (LD)' },
  { code: 'SS', label: 'Senior Citizen (SS)' },
];
const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function parseDurationMinutes(str?: string): number {
  if (!str) return 99999;
  const m = str.match(/(\d+)\s*[:h]\s*(\d+)/i);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return 99999;
}

export const TrainSearchPanel: React.FC<TrainSearchPanelProps> = ({ onAskAiCompare }) => {
  const [fromCode, setFromCode] = useState('NDLS');
  const [toCode, setToCode] = useState('BCT');
  const [dateIso, setDateIso] = useState(todayISO());
  const [travelClass, setTravelClass] = useState('3A');
  const [quota, setQuota] = useState('GN');
  const [sortBy, setSortBy] = useState<'departure' | 'duration'>('departure');

  const [trains, setTrains] = useState<TrainBetweenItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [availByTrain, setAvailByTrain] = useState<
    Record<string, { loading: boolean; data?: TrainAvailabilityData; error?: string }>
  >({});
  const [delayByTrain, setDelayByTrain] = useState<
    Record<string, { loading: boolean; data?: TrainDelayData; error?: string }>
  >({});

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromCode.trim() || !toCode.trim()) return;
    setLoading(true);
    setError(null);
    setHasSearched(true);
    setAvailByTrain({});
    setDelayByTrain({});

    try {
      const ddmm = isoToDDMMYYYY(dateIso);
      const res = await apiGet<TrainBetweenItem[] | { trains?: TrainBetweenItem[] }>(
        `/api/rail/trains/between?from=${encodeURIComponent(fromCode)}&to=${encodeURIComponent(toCode)}&date=${encodeURIComponent(ddmm)}`,
      );
      if (!res.success) {
        setError(res.error || 'Could not fetch trains for this route.');
        setTrains([]);
      } else {
        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.trains)
            ? res.data.trains
            : [];
        setTrains(list);
      }
    } catch {
      setError('Unable to reach live railway service.');
      setTrains([]);
    } finally {
      setLoading(false);
    }
  };

  const swapStations = () => {
    setFromCode(toCode);
    setToCode(fromCode);
  };

  const checkAvailability = async (train: TrainBetweenItem, alternate = false) => {
    const trainNo = train.train_no;
    setAvailByTrain((prev) => ({ ...prev, [trainNo]: { loading: true } }));
    try {
      const ddmm = isoToDDMMYYYY(dateIso);
      const useFrom = train.from_stn_code || fromCode;
      const useTo = train.to_stn_code || toCode;
      const res = await apiGet<TrainAvailabilityData>(
        `/api/rail/trains/${encodeURIComponent(trainNo)}/availability?from=${encodeURIComponent(useFrom)}&to=${encodeURIComponent(useTo)}&date=${encodeURIComponent(ddmm)}&class=${encodeURIComponent(travelClass)}&quota=${encodeURIComponent(quota)}${alternate ? '&alternate=true' : ''}`,
      );
      if (!res.success) {
        setAvailByTrain((prev) => ({
          ...prev,
          [trainNo]: { loading: false, error: res.error || 'Availability unavailable' },
        }));
      } else {
        setAvailByTrain((prev) => ({
          ...prev,
          [trainNo]: { loading: false, data: res.data },
        }));
      }
    } catch {
      setAvailByTrain((prev) => ({
        ...prev,
        [trainNo]: { loading: false, error: 'Failed to check availability' },
      }));
    }
  };

  const checkDelays = async (trainNo: string) => {
    setDelayByTrain((prev) => ({ ...prev, [trainNo]: { loading: true } }));
    try {
      const res = await apiGet<TrainDelayData>(`/api/rail/trains/${encodeURIComponent(trainNo)}/delays`);
      if (!res.success) {
        setDelayByTrain((prev) => ({
          ...prev,
          [trainNo]: { loading: false, error: res.error || 'No recent delay history' },
        }));
      } else {
        setDelayByTrain((prev) => ({
          ...prev,
          [trainNo]: { loading: false, data: res.data },
        }));
      }
    } catch {
      setDelayByTrain((prev) => ({
        ...prev,
        [trainNo]: { loading: false, error: 'Could not load delay history' },
      }));
    }
  };

  const sortedTrains = [...trains].sort((a, b) => {
    if (sortBy === 'duration') {
      return parseDurationMinutes(a.travel_time) - parseDurationMinutes(b.travel_time);
    }
    return (a.from_time || '').localeCompare(b.from_time || '');
  });

  return (
    <div className="space-y-5">
      {/* Search Form Card */}
      <form
        onSubmit={handleSearch}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-3">
            <StationInput label="From Station" value={fromCode} onChange={setFromCode} />
          </div>

          <div className="flex justify-center md:col-span-1 md:pb-1">
            <button
              type="button"
              onClick={swapStations}
              title="Swap origin & destination"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-[#0F2942] hover:bg-slate-100 hover:text-[#0F2942]"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="md:col-span-3">
            <StationInput label="To Station" value={toCode} onChange={setToCode} />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Journey Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm font-medium text-slate-900 focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#173a5c] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Search Direct Trains
            </button>
          </div>
        </div>

        {/* Class, Quota, and AI Compare Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500">Class:</span>
              <div className="flex flex-wrap gap-1">
                {TRAVEL_CLASSES.map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setTravelClass(cls)}
                    className={`font-mono-code rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      travelClass === cls
                        ? 'bg-[#0F2942] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500">Quota:</span>
              <select
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-[#0F2942] focus:outline-none"
              >
                {QUOTAS.map((q) => (
                  <option key={q.code} value={q.code}>
                    {q.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onAskAiCompare(
                `Compare trains from ${fromCode} to ${toCode} on ${isoToDDMMYYYY(dateIso)} for class ${travelClass} in ${quota} quota. Highlight the top recommendation, seat availability, fares, and punctuality.`,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-900 ring-1 ring-amber-300 transition hover:bg-amber-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#C84B31]" />
            Ask RailGuide AI to Analyze & Compare
          </button>
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Results Header */}
      {hasSearched && !loading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-slate-700">
            Showing <span className="font-bold text-slate-900">{sortedTrains.length}</span> direct train
            {sortedTrains.length === 1 ? '' : 's'} from{' '}
            <span className="font-mono-code font-bold text-[#0F2942]">{fromCode}</span> to{' '}
            <span className="font-mono-code font-bold text-[#0F2942]">{toCode}</span> on{' '}
            <span className="font-mono-code">{isoToDDMMYYYY(dateIso)}</span>
          </div>

          {sortedTrains.length > 1 && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Sort by:</span>
              <button
                type="button"
                onClick={() => setSortBy('departure')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  sortBy === 'departure'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                Departure
              </button>
              <button
                type="button"
                onClick={() => setSortBy('duration')}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  sortBy === 'duration'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                Fastest
              </button>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {hasSearched && !loading && !error && sortedTrains.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No direct trains found between {fromCode} and {toCode} for this query.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            If the city has multiple terminals (e.g., Delhi: NDLS/NZM/DLI/ANVT or Mumbai: CSMT/MMCT/LTT/BDTS),
            try an alternate station code or ask RailGuide AI to search across all city stations.
          </p>
        </div>
      )}

      {/* Train List */}
      <div className="space-y-3.5">
        {sortedTrains.map((train) => {
          const availState = availByTrain[train.train_no];
          const delayState = delayByTrain[train.train_no];
          const runDays = (train.running_days || '1111111').split('');

          return (
            <div
              key={train.train_no}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                {/* Train Identity */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code rounded-lg bg-[#0F2942] px-2.5 py-0.5 text-xs font-bold text-white">
                      {train.train_no}
                    </span>
                    <h3 className="text-base font-bold text-slate-900">{train.train_name}</h3>
                    {train.type && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {train.type}
                      </span>
                    )}
                  </div>

                  {/* Running days */}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <div className="flex items-center gap-1">
                      {DAY_LABELS.map((d, idx) => {
                        const runs = runDays[idx] === '1';
                        return (
                          <span
                            key={idx}
                            className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                              runs
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-300'
                            }`}
                          >
                            {d}
                          </span>
                        );
                      })}
                    </div>
                    {train.distance && <span>{train.distance} km</span>}
                    {typeof train.halts === 'number' && <span>• {train.halts} halts</span>}
                  </div>
                </div>

                {/* Timings */}
                <div className="flex items-center gap-5 rounded-xl bg-slate-50 px-4 py-2.5">
                  <div>
                    <div className="font-mono-code text-lg font-bold text-slate-900">
                      {train.from_time}
                    </div>
                    <div className="text-xs font-semibold text-slate-600">
                      {train.from_stn_code || fromCode}
                    </div>
                  </div>
                  <div className="flex flex-col items-center px-2">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <Clock className="h-3 w-3" />
                      {train.travel_time}
                    </div>
                    <div className="mt-1 h-0.5 w-20 bg-slate-300" />
                  </div>
                  <div className="text-right">
                    <div className="font-mono-code text-lg font-bold text-slate-900">
                      {train.to_time}
                    </div>
                    <div className="text-xs font-semibold text-slate-600">
                      {train.to_stn_code || toCode}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void checkAvailability(train, false)}
                    disabled={availState?.loading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C84B31] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#b03e26] disabled:opacity-60"
                  >
                    {availState?.loading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <IndianRupee className="h-3.5 w-3.5" />
                    )}
                    Check {travelClass} ({quota})
                  </button>

                  <button
                    type="button"
                    onClick={() => void checkDelays(train.train_no)}
                    disabled={delayState?.loading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {delayState?.loading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Timer className="h-3.5 w-3.5" />
                    )}
                    Punctuality
                  </button>
                </div>
              </div>

              {/* Availability & Fare Drawer */}
              {availState && !availState.loading && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  {availState.error ? (
                    <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                      {availState.error}
                    </div>
                  ) : (
                    availState.data && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              {travelClass} • {quota} Availability
                            </span>
                            {availState.data.fare?.totalFare !== undefined && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                                ₹{availState.data.fare.totalFare}
                                {availState.data.fare.baseFare ? (
                                  <span className="font-normal text-slate-300">
                                    (Base ₹{availState.data.fare.baseFare})
                                  </span>
                                ) : null}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => void checkAvailability(train, true)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#C84B31] hover:underline"
                          >
                            <TrendingUp className="h-3.5 w-3.5" />
                            Load More Alternate Dates
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                          {(availState.data.availability || []).map((entry, idx) => {
                            const statusText = entry.availabilityText || entry.status || '';
                            const decoded = classifyStatusText(statusText);
                            const badgeClasses: Record<string, string> = {
                              emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900',
                              amber: 'border-amber-200 bg-amber-50 text-amber-900',
                              orange: 'border-orange-200 bg-orange-50 text-orange-900',
                              rose: 'border-rose-200 bg-rose-50 text-rose-900',
                              slate: 'border-slate-200 bg-slate-50 text-slate-700',
                            };
                            return (
                              <div
                                key={`${entry.date}-${idx}`}
                                className={`rounded-xl border p-3 ${badgeClasses[decoded.tone]}`}
                              >
                                <div className="flex items-center justify-between text-[11px] font-semibold">
                                  <span className="font-mono-code">{entry.date}</span>
                                  <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold">
                                    {decoded.code}
                                  </span>
                                </div>
                                <div className="mt-1 text-sm font-bold">{statusText || 'Check'}</div>
                                {(entry.prediction || entry.confirmProbability) && (
                                  <div className="mt-0.5 text-[11px] opacity-85">
                                    Est: {entry.prediction || entry.confirmProbability}
                                  </div>
                                )}
                                <div className="mt-1 text-[10px] opacity-80">{decoded.explanation}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}

              {/* Delay History Drawer */}
              {delayState && !delayState.loading && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  {delayState.error ? (
                    <span className="text-xs text-slate-600">{delayState.error}</span>
                  ) : (
                    delayState.data?.summary && (
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-bold text-slate-800">3-Month Punctuality Summary</span>
                          {delayState.data.period && (
                            <span className="ml-2 text-slate-500">
                              ({delayState.data.period.fromDate} to {delayState.data.period.toDate})
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-4">
                          <span>
                            Runs tracked:{' '}
                            <strong className="text-slate-900">
                              {delayState.data.summary.totalRuns ?? '—'}
                            </strong>
                          </span>
                          <span>
                            Avg delay:{' '}
                            <strong className="text-slate-900">
                              {delayState.data.summary.averageDelayMinutes ?? '—'} min
                            </strong>
                          </span>
                          <span>
                            Avg destination delay:{' '}
                            <strong className="text-slate-900">
                              {delayState.data.summary.averageDestinationArrivalDelayMinutes ?? '—'} min
                            </strong>
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* IRCTC Disclaimer */}
      <p className="text-center text-xs text-slate-400">
        Waitlist predictions are estimates based on trends, not guarantees. Always verify final availability and
        book tickets through official IRCTC channels.
      </p>
    </div>
  );
};
