import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Route,
  Search,
  Train,
} from 'lucide-react';
import { apiGet } from '../lib/api';
import { isoToDDMMYYYY, todayISO } from '../lib/waitlist';
import { StationInput } from './StationInput';

type LiveSubMode = 'train' | 'station' | 'schedule';

interface LiveTrainTimelineItem {
  type?: string;
  status?: string;
  stationCode: string;
  stationName: string;
  platform?: string;
  distanceKm?: string | number;
  delayMinutes?: number;
  arrival?: { scheduled?: string; actual?: string; delay?: string };
  departure?: { scheduled?: string; actual?: string; delay?: string };
}

interface LiveTrainData {
  trainNo?: string;
  trainName?: string;
  date?: string;
  statusNote?: string;
  lastUpdate?: string;
  currentStationCode?: string;
  progress?: {
    journeyStatus?: string;
    percent?: number;
    percentage?: number;
    currentDistanceKm?: number;
    distanceFromSource?: number;
    totalDistance?: number;
    totalDistanceKm?: number;
  };
  timeline?: LiveTrainTimelineItem[];
  coachPosition?: Array<{ type?: string; number?: string; position?: string; coachClass?: string }>;
}

interface StationBoardTrain {
  trainNo: string;
  trainName: string;
  source?: string;
  sourceName?: string;
  dest?: string;
  destName?: string;
  trainType?: string;
  platform?: string;
  cancelled?: boolean;
  arrival?: { actual?: string; scheduled?: string; delay?: number; delayed?: boolean };
  departure?: { actual?: string; scheduled?: string; delay?: number; delayed?: boolean };
}

interface TrainInfoData {
  trainInfo?: {
    train_no?: string;
    train_name?: string;
    from_stn_name?: string;
    from_stn_code?: string;
    to_stn_name?: string;
    to_stn_code?: string;
    from_time?: string;
    to_time?: string;
    travel_time?: string;
    running_days?: string;
    type?: string;
  };
  route?: Array<{
    stnCode: string;
    stnName: string;
    arrival?: string;
    departure?: string;
    halt?: string;
    distance?: string;
    day?: string;
  }>;
}

export const LiveStatusPanel: React.FC = () => {
  const [mode, setMode] = useState<LiveSubMode>('train');

  // Live train tracking state
  const [trainNo, setTrainNo] = useState('12951');
  const [trackDateIso, setTrackDateIso] = useState(todayISO());
  const [trainData, setTrainData] = useState<LiveTrainData | null>(null);

  // Live station board state
  const [stationCode, setStationCode] = useState('NDLS');
  const [hours, setHours] = useState<2 | 4 | 8>(2);
  const [stationBoard, setStationBoard] = useState<{
    summary?: string;
    totalTrains?: number;
    trains?: StationBoardTrain[];
  } | null>(null);

  // Train schedule state
  const [schedTrainNo, setSchedTrainNo] = useState('12301');
  const [scheduleData, setScheduleData] = useState<TrainInfoData | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrackTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setTrainData(null);
    try {
      const ddmm = isoToDDMMYYYY(trackDateIso);
      const res = await apiGet<LiveTrainData>(
        `/api/rail/trains/${encodeURIComponent(trainNo.trim())}/live?date=${encodeURIComponent(ddmm)}`,
      );
      if (!res.success || !res.data) {
        setError(res.error || 'Live tracking unavailable for this train/date.');
      } else {
        setTrainData(res.data);
      }
    } catch {
      setError('Could not fetch live train status.');
    } finally {
      setLoading(false);
    }
  };

  const handleStationBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStationBoard(null);
    try {
      const res = await apiGet<{ summary?: string; totalTrains?: number; trains?: StationBoardTrain[] }>(
        `/api/rail/stations/${encodeURIComponent(stationCode.trim())}/live?hrs=${hours}`,
      );
      if (!res.success || !res.data) {
        setError(res.error || 'Live station board unavailable.');
      } else {
        setStationBoard(res.data);
      }
    } catch {
      setError('Could not fetch live station board.');
    } finally {
      setLoading(false);
    }
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setScheduleData(null);
    try {
      const res = await apiGet<TrainInfoData>(
        `/api/rail/trains/${encodeURIComponent(schedTrainNo.trim())}/info`,
      );
      if (!res.success || !res.data) {
        setError(res.error || 'Train schedule not found.');
      } else {
        setScheduleData(res.data);
      }
    } catch {
      setError('Could not fetch train schedule.');
    } finally {
      setLoading(false);
    }
  };

  const stoppages = (trainData?.timeline || []).filter((t) => t.type !== 'intermediate');
  const progressPct =
    trainData?.progress?.percent ?? trainData?.progress?.percentage ?? undefined;

  return (
    <div className="space-y-5">
      {/* Sub-mode Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('train');
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            mode === 'train'
              ? 'bg-[#0F2942] text-white shadow-xs'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <Navigation className="h-3.5 w-3.5" />
          Live Train Running Status
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('station');
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            mode === 'station'
              ? 'bg-[#0F2942] text-white shadow-xs'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          Live Station Board
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('schedule');
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            mode === 'schedule'
              ? 'bg-[#0F2942] text-white shadow-xs'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          <Route className="h-3.5 w-3.5" />
          Full Train Route & Schedule
        </button>
      </div>

      {/* Mode 1: Live Train */}
      {mode === 'train' && (
        <div className="space-y-4">
          <form
            onSubmit={handleTrackTrain}
            className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-12 sm:items-end"
          >
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                5-Digit Train Number
              </label>
              <div className="relative">
                <Train className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  maxLength={5}
                  value={trainNo}
                  onChange={(e) => setTrainNo(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 12951"
                  className="font-mono-code w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm font-semibold text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Start Date (Today – 5 days ago)
              </label>
              <input
                type="date"
                value={trackDateIso}
                onChange={(e) => setTrackDateIso(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 text-sm font-semibold text-white hover:bg-[#173a5c] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Track Live
              </button>
            </div>
          </form>

          {trainData && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code rounded-lg bg-[#0F2942] px-2.5 py-0.5 text-xs font-bold text-white">
                      {trainData.trainNo}
                    </span>
                    <h3 className="text-base font-bold text-slate-900">{trainData.trainName}</h3>
                  </div>
                  {trainData.statusNote && (
                    <p className="mt-1.5 text-sm font-semibold text-[#C84B31]">
                      {trainData.statusNote}
                    </p>
                  )}
                  {trainData.lastUpdate && (
                    <p className="mt-0.5 text-xs text-slate-400">Updated: {trainData.lastUpdate}</p>
                  )}
                </div>

                {typeof progressPct === 'number' && (
                  <div className="min-w-[180px] rounded-xl bg-slate-50 p-3 text-xs">
                    <div className="flex justify-between font-semibold text-slate-700">
                      <span>Route Progress</span>
                      <span>{progressPct.toFixed(1)}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {trainData.coachPosition && trainData.coachPosition.length > 0 && (
                <div>
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Coach Composition
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {trainData.coachPosition.map((c, idx) => (
                      <span
                        key={idx}
                        title={c.coachClass || c.type}
                        className="font-mono-code rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-800"
                      >
                        {c.number || c.type}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {stoppages.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Station</th>
                        <th className="px-3 py-2">PF</th>
                        <th className="px-3 py-2">Arrival (Sch / Act)</th>
                        <th className="px-3 py-2">Departure (Sch / Act)</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stoppages.map((stop, idx) => {
                        const isCurrent =
                          stop.status === 'current' ||
                          stop.stationCode === trainData.currentStationCode;
                        return (
                          <tr
                            key={`${stop.stationCode}-${idx}`}
                            className={isCurrent ? 'bg-amber-50/70 font-semibold' : ''}
                          >
                            <td className="px-3 py-2.5">
                              <span className="font-medium text-slate-900">{stop.stationName}</span>{' '}
                              <span className="font-mono-code text-slate-500">
                                ({stop.stationCode})
                              </span>
                            </td>
                            <td className="font-mono-code px-3 py-2.5 text-slate-600">
                              {stop.platform || '—'}
                            </td>
                            <td className="font-mono-code px-3 py-2.5 text-slate-700">
                              {stop.arrival?.scheduled || '—'} / {stop.arrival?.actual || '—'}
                              {stop.arrival?.delay ? (
                                <span className="ml-1 text-rose-600">({stop.arrival.delay})</span>
                              ) : null}
                            </td>
                            <td className="font-mono-code px-3 py-2.5 text-slate-700">
                              {stop.departure?.scheduled || '—'} / {stop.departure?.actual || '—'}
                              {stop.departure?.delay ? (
                                <span className="ml-1 text-rose-600">({stop.departure.delay})</span>
                              ) : null}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isCurrent
                                    ? 'bg-amber-200 text-amber-950'
                                    : stop.status === 'passed'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {isCurrent ? 'Current' : stop.status || 'Scheduled'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Live Station Board */}
      {mode === 'station' && (
        <div className="space-y-4">
          <form
            onSubmit={handleStationBoard}
            className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-12 sm:items-end"
          >
            <div className="sm:col-span-5">
              <StationInput
                label="Station Code"
                value={stationCode}
                onChange={setStationCode}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Time Window
              </label>
              <div className="flex gap-2">
                {([2, 4, 8] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHours(h)}
                    className={`flex-1 rounded-xl py-2.5 text-xs font-bold transition ${
                      hours === h
                        ? 'bg-[#0F2942] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Next {h} hrs
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 text-sm font-semibold text-white hover:bg-[#173a5c] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                View Board
              </button>
            </div>
          </form>

          {stationBoard && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  {stationBoard.summary || `Live trains at ${stationCode}`}
                </h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {stationBoard.totalTrains ?? stationBoard.trains?.length ?? 0} trains
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {(stationBoard.trains || []).map((t, idx) => (
                  <div
                    key={`${t.trainNo}-${idx}`}
                    className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code rounded bg-[#0F2942] px-2 py-0.5 text-xs font-bold text-white">
                          {t.trainNo}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{t.trainName}</span>
                        {t.cancelled && (
                          <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                            CANCELLED
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {t.sourceName || t.source} → {t.destName || t.dest}
                        {t.platform ? ` • PF ${t.platform}` : ''}
                      </div>
                    </div>

                    <div className="flex gap-5 text-xs">
                      <div>
                        <span className="text-slate-400">Arr: </span>
                        <span className="font-mono-code font-bold text-slate-800">
                          {t.arrival?.actual || t.arrival?.scheduled || '—'}
                        </span>
                        {t.arrival?.delay ? (
                          <span className="ml-1 text-rose-600">(+{t.arrival.delay}m)</span>
                        ) : null}
                      </div>
                      <div>
                        <span className="text-slate-400">Dep: </span>
                        <span className="font-mono-code font-bold text-slate-800">
                          {t.departure?.actual || t.departure?.scheduled || '—'}
                        </span>
                        {t.departure?.delay ? (
                          <span className="ml-1 text-rose-600">(+{t.departure.delay}m)</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode 3: Full Train Schedule */}
      {mode === 'schedule' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSchedule}
            className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                5-Digit Train Number
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  maxLength={5}
                  value={schedTrainNo}
                  onChange={(e) => setSchedTrainNo(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 12301"
                  className="font-mono-code w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm font-semibold text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-semibold text-white hover:bg-[#173a5c] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />}
              Get Route & Schedule
            </button>
          </form>

          {scheduleData?.trainInfo && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono-code rounded-lg bg-[#0F2942] px-2.5 py-0.5 text-xs font-bold text-white">
                    {scheduleData.trainInfo.train_no}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {scheduleData.trainInfo.train_name}
                  </h3>
                  {scheduleData.trainInfo.type && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {scheduleData.trainInfo.type}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {scheduleData.trainInfo.from_stn_name} ({scheduleData.trainInfo.from_stn_code}) •{' '}
                  {scheduleData.trainInfo.from_time} → {scheduleData.trainInfo.to_stn_name} (
                  {scheduleData.trainInfo.to_stn_code}) • {scheduleData.trainInfo.to_time} (
                  {scheduleData.trainInfo.travel_time})
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Station</th>
                      <th className="px-3 py-2">Arr</th>
                      <th className="px-3 py-2">Dep</th>
                      <th className="px-3 py-2">Halt</th>
                      <th className="px-3 py-2">Day</th>
                      <th className="px-3 py-2">Dist</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(scheduleData.route || []).map((stn, idx) => (
                      <tr key={`${stn.stnCode}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                        <td className="px-3 py-2">
                          <span className="font-medium text-slate-900">{stn.stnName}</span>{' '}
                          <span className="font-mono-code text-slate-500">({stn.stnCode})</span>
                        </td>
                        <td className="font-mono-code px-3 py-2 text-slate-700">{stn.arrival || '—'}</td>
                        <td className="font-mono-code px-3 py-2 text-slate-700">
                          {stn.departure || '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-500">{stn.halt || '—'}</td>
                        <td className="px-3 py-2 text-slate-500">{stn.day || '—'}</td>
                        <td className="font-mono-code px-3 py-2 text-slate-600">
                          {stn.distance ? `${stn.distance} km` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
          <AlertCircle className="h-4.5 w-4.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
