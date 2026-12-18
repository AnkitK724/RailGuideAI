import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { apiGet } from '../lib/api';
import { MULTI_STATION_HUBS } from '../lib/waitlist';
import { StationItem } from '../types';

interface StationInputProps {
  label: string;
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
}

export const StationInput: React.FC<StationInputProps> = ({
  label,
  value,
  onChange,
  placeholder = 'e.g. NDLS or New Delhi',
}) => {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<StationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiGet<{ stations?: StationItem[] }>(
          `/api/rail/stations/search?q=${encodeURIComponent(trimmed)}`,
        );
        if (res.success && Array.isArray(res.data?.stations)) {
          setResults(res.data.stations);
        } else {
          setResults([]);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [query, open]);

  const selectStation = (code: string) => {
    const upper = code.toUpperCase();
    setQuery(upper);
    onChange(upper);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setOpen(true);
            if (/^[A-Za-z0-9]{1,5}$/.test(val.trim())) {
              onChange(val.trim().toUpperCase());
            }
          }}
          placeholder={placeholder}
          className="font-mono-code w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-8 pl-9 text-sm font-semibold text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
        />
        {loading && (
          <Search className="absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 animate-pulse text-amber-600" />
        )}
      </div>

      {open && (
        <div className="absolute z-30 mt-1.5 max-h-72 w-full min-w-[260px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          {results.length > 0 ? (
            <div className="space-y-0.5">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Matching Stations
              </div>
              {results.map((stn) => (
                <button
                  key={stn.code}
                  type="button"
                  onClick={() => selectStation(stn.code)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100"
                >
                  <span className="truncate font-medium text-slate-800">{stn.name}</span>
                  <span className="font-mono-code ml-2 shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-bold text-[#0F2942]">
                    {stn.code}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2 p-1">
              <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Major Multi-Station Hubs
              </div>
              {MULTI_STATION_HUBS.map((hub) => (
                <div key={hub.city} className="space-y-1">
                  <div className="px-1 text-[11px] font-semibold text-slate-600">{hub.city}</div>
                  <div className="flex flex-wrap gap-1">
                    {hub.stations.map((s) => (
                      <button
                        key={s.code}
                        type="button"
                        title={s.name}
                        onClick={() => selectStation(s.code)}
                        className="font-mono-code rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-[#0F2942] hover:border-[#0F2942] hover:bg-slate-100"
                      >
                        {s.code}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
