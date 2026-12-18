import {
  cancelList,
  checkPNRStatus,
  configure,
  fareLookup,
  getAvailability,
  getTrainDelays,
  getTrainInfo,
  liveAtStation,
  searchTrainBetweenStations,
  stationAmenities,
  stationByCode,
  stationsByName,
  trackTrain,
  trackTrainV2,
  trainByNumber,
  trainsByName,
} from 'railkit';
import { FunctionDeclaration, Type } from '@google/genai';

export interface RailKitResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
}

const VALID_AVAIL_CLASSES = new Set(['2S', 'SL', '3A', '3E', '2A', '1A', 'CC', 'EC']);
const VALID_AVAIL_QUOTAS = new Set(['GN', 'LD', 'SS', 'TQ']);
const VALID_FARE_CLASSES = new Set([
  '1A', '2A', '3A', '3E', 'CC', 'EC', 'EA', 'FC', 'SL', '2S', 'VS', 'CH', 'HS', 'VC', 'VA',
]);
const VALID_FARE_QUOTAS = new Set([
  'GN', 'TQ', 'LD', 'DF', 'FT', 'LB', 'PT', 'YU', 'DP', 'HP', 'PH', 'SS',
]);

/**
 * Formats a Date object as DD-MM-YYYY in IST (Asia/Kolkata).
 */
export function formatDateIST(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${day}-${month}-${year}`;
}

/**
 * Returns today, tomorrow, and day-after-tomorrow dates in IST.
 */
export function getTodayISTInfo(): {
  ddmmyyyy: string;
  isoToday: string;
  isoTomorrow: string;
  isoDayAfter: string;
  ddmmyyyyTomorrow: string;
  ddmmyyyyDayAfter: string;
  readable: string;
  weekday: string;
} {
  const now = new Date();
  const ddmmyyyy = formatDateIST(now);
  const [dd, mm, yyyy] = ddmmyyyy.split('-');
  const isoToday = `${yyyy}-${mm}-${dd}`;
  const ddmmyyyyTomorrow = addDaysDDMMYYYY(ddmmyyyy, 1);
  const [tdd, tmm, tyyyy] = ddmmyyyyTomorrow.split('-');
  const isoTomorrow = `${tyyyy}-${tmm}-${tdd}`;
  const ddmmyyyyDayAfter = addDaysDDMMYYYY(ddmmyyyy, 2);
  const [pdd, pmm, pyyyy] = ddmmyyyyDayAfter.split('-');
  const isoDayAfter = `${pyyyy}-${pmm}-${pdd}`;
  const readable = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const weekday = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
  }).format(now);
  return {
    ddmmyyyy,
    isoToday,
    isoTomorrow,
    isoDayAfter,
    ddmmyyyyTomorrow,
    ddmmyyyyDayAfter,
    readable,
    weekday,
  };
}

/**
 * Normalizes common date inputs (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD/MM, "today"/"aaj",
 * "tomorrow"/"kal", "parso", or natural strings like "25 Dec") to DD-MM-YYYY expected by RailKit.
 */
export function normalizeDateDDMMYYYY(input?: string): string {
  const todayStr = formatDateIST(new Date());
  if (!input || !input.trim()) {
    return todayStr;
  }
  const raw = input.trim();
  const lower = raw.toLowerCase();
  if (lower === 'today' || lower === 'aaj') {
    return todayStr;
  }
  if (lower === 'tomorrow' || lower === 'kal' || lower === 'kl') {
    return addDaysDDMMYYYY(todayStr, 1);
  }
  if (lower === 'day after tomorrow' || lower === 'parso' || lower === 'parson' || lower === 'prs') {
    return addDaysDDMMYYYY(todayStr, 2);
  }

  // Already DD-MM-YYYY or DD/MM/YYYY
  const dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}-${dmy[2].padStart(2, '0')}-${dmy[3]}`;
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    return `${ymd[3].padStart(2, '0')}-${ymd[2].padStart(2, '0')}-${ymd[1]}`;
  }

  // Short DD/MM or DD-MM without year -> infer next upcoming date in IST
  const dm = raw.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (dm) {
    const day = Number(dm[1]);
    const month = Number(dm[2]);
    const [tDay, tMonth, tYear] = todayStr.split('-').map(Number);
    const year = month < tMonth || (month === tMonth && day < tDay) ? tYear + 1 : tYear;
    return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
  }

  // Natural language parse fallback (e.g. "25 dec", "25 Dec 2026")
  const hasYear = /\b20\d{2}\b/.test(raw);
  if (hasYear) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return formatDateIST(parsed);
    }
  } else {
    const [, tMonth, tYear] = todayStr.split('-').map(Number);
    const candidate = new Date(`${raw} ${tYear}`);
    if (!Number.isNaN(candidate.getTime())) {
      const formatted = formatDateIST(candidate);
      const [, cMonth] = formatted.split('-').map(Number);
      if (cMonth < tMonth) {
        const nextYr = new Date(`${raw} ${tYear + 1}`);
        if (!Number.isNaN(nextYr.getTime())) {
          return formatDateIST(nextYr);
        }
      }
      return formatted;
    }
  }

  return raw;
}

/**
 * Adds N days to a DD-MM-YYYY date string and returns DD-MM-YYYY.
 */
export function addDaysDDMMYYYY(ddmmyyyy: string, offsetDays: number): string {
  const m = ddmmyyyy.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return ddmmyyyy;
  const date = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  date.setUTCDate(date.getUTCDate() + offsetDays);
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(date.getUTCFullYear());
  return `${dd}-${mm}-${yyyy}`;
}

const STATION_ALIASES: Record<string, string> = {
  DELHI: 'NDLS',
  DILLI: 'NDLS',
  'NEW DELHI': 'NDLS',
  AMRITSAR: 'ASR',
  AMBARSAR: 'ASR',
  MUMBAI: 'CSMT',
  BOMBAY: 'CSMT',
  KOLKATA: 'HWH',
  CALCUTTA: 'HWH',
  HOWRAH: 'HWH',
  BANGALORE: 'SBC',
  BENGALURU: 'SBC',
  CHENNAI: 'MAS',
  MADRAS: 'MAS',
  HYDERABAD: 'SC',
  SECUNDERABAD: 'SC',
  VARANASI: 'BSB',
  BANARAS: 'BSB',
  PRAYAGRAJ: 'PRYJ',
  ALLAHABAD: 'PRYJ',
  PATNA: 'PNBE',
  JAIPUR: 'JP',
  LUCKNOW: 'LKO',
  AHMEDABAD: 'ADI',
  PUNE: 'PUNE',
  CHANDIGARH: 'CDG',
  LUDHIANA: 'LDH',
  JALANDHAR: 'JUC',
  JAMMU: 'JAT',
};

function normalizeStationCode(code: string): string {
  const cleaned = code.trim().toUpperCase().replace(/\s+/g, ' ');
  if (STATION_ALIASES[cleaned]) {
    return STATION_ALIASES[cleaned];
  }
  return cleaned.replace(/[^A-Z0-9]/g, '');
}

function normalizeTrainNumber(num: string): string {
  return num.trim().replace(/\D/g, '').slice(0, 5);
}

function normalizeTravelClass(cls?: string): string {
  if (!cls) return '3A';
  const upper = cls.trim().toUpperCase();
  const aliases: Record<string, string> = {
    'AC 3 TIER': '3A',
    'AC 3': '3A',
    AC3: '3A',
    '3AC': '3A',
    'THIRD AC': '3A',
    '3 TIER': '3A',
    '3E': '3E',
    '3AC ECONOMY': '3E',
    'AC 2 TIER': '2A',
    'AC 2': '2A',
    AC2: '2A',
    '2AC': '2A',
    'SECOND AC': '2A',
    'FIRST AC': '1A',
    'AC 1': '1A',
    AC1: '1A',
    '1AC': '1A',
    SLEEPER: 'SL',
    'SLEEPER CLASS': 'SL',
    'CHAIR CAR': 'CC',
    'SECOND SEATING': '2S',
    '2ND SEATING': '2S',
    EXECUTIVE: 'EC',
  };
  return aliases[upper] ?? upper;
}

function normalizeQuota(quota?: string): string {
  if (!quota) return 'GN';
  const upper = quota.trim().toUpperCase();
  const aliases: Record<string, string> = {
    GENERAL: 'GN',
    GEN: 'GN',
    TATKAL: 'TQ',
    LADIES: 'LD',
    SENIOR: 'SS',
    'SENIOR CITIZEN': 'SS',
    'LOWER BERTH': 'SS',
    'PREMIUM TATKAL': 'PT',
  };
  return aliases[upper] ?? upper;
}

/**
 * Configures the RailKit SDK synchronously before initiating an API call.
 */
function ensureRailKitConfigured(apiKey?: string): string | null {
  const key = (apiKey || process.env.RAILKIT_API_KEY || '').trim();
  if (!key) return null;
  configure(key);
  return key;
}

async function runRailKitCall<T>(
  apiKey: string | undefined,
  fn: () => Promise<RailKitResult<T>>,
): Promise<RailKitResult<T>> {
  const key = ensureRailKitConfigured(apiKey);
  if (!key) {
    return {
      success: false,
      error: 'RailKit API key is not configured. Please add your RailKit key in Settings.',
      statusCode: 401,
    };
  }
  try {
    return await fn();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected RailKit error';
    return { success: false, error: message };
  }
}

export const railkitService = {
  async searchStations(query: string, apiKey?: string): Promise<RailKitResult> {
    const trimmed = query.trim();
    if (!trimmed) {
      return { success: false, error: 'Station search query cannot be empty.' };
    }
    return runRailKitCall(apiKey, async () => {
      // If it looks like a 1-5 char uppercase station code, try exact lookup too
      if (/^[A-Za-z0-9]{1,5}$/.test(trimmed) && trimmed === trimmed.toUpperCase()) {
        const byCode = await stationByCode(trimmed);
        if (byCode?.success && byCode.data) {
          const nameRes = trimmed.length >= 2 ? await stationsByName(trimmed) : null;
          const extras = Array.isArray(nameRes?.data?.stations) ? nameRes.data.stations : [];
          const merged = [byCode.data, ...extras.filter((s: { code?: string }) => s.code !== byCode.data.code)];
          return { success: true, data: { stations: merged } };
        }
      }
      if (trimmed.length < 2) {
        return { success: false, error: 'Please provide at least 2 characters to search stations.' };
      }
      return stationsByName(trimmed);
    });
  },

  async getStationByCode(code: string, apiKey?: string): Promise<RailKitResult> {
    const stn = normalizeStationCode(code);
    return runRailKitCall(apiKey, () => stationByCode(stn));
  },

  async getStationAmenities(code: string, apiKey?: string): Promise<RailKitResult> {
    const stn = normalizeStationCode(code);
    return runRailKitCall(apiKey, () => stationAmenities(stn));
  },

  async liveAtStation(code: string, hours: 2 | 4 | 8 = 2, apiKey?: string): Promise<RailKitResult> {
    const stn = normalizeStationCode(code);
    return runRailKitCall(apiKey, () => liveAtStation(stn, hours));
  },

  async searchTrainsBetweenStations(
    fromStation: string,
    toStation: string,
    date?: string,
    apiKey?: string,
  ): Promise<RailKitResult> {
    const fromCode = normalizeStationCode(fromStation);
    const toCode = normalizeStationCode(toStation);
    const normDate = date ? normalizeDateDDMMYYYY(date) : undefined;
    return runRailKitCall(apiKey, () => searchTrainBetweenStations(fromCode, toCode, normDate));
  },

  async checkSeatAvailability(
    trainNumber: string,
    fromStation: string,
    toStation: string,
    date: string,
    travelClass = '3A',
    quota = 'GN',
    apiKey?: string,
  ): Promise<RailKitResult> {
    const trainNo = normalizeTrainNumber(trainNumber);
    const fromCode = normalizeStationCode(fromStation);
    const toCode = normalizeStationCode(toStation);
    const normDate = normalizeDateDDMMYYYY(date);
    const cls = normalizeTravelClass(travelClass);
    const q = normalizeQuota(quota);

    if (!VALID_AVAIL_CLASSES.has(cls)) {
      return {
        success: false,
        error: `Seat availability supports classes 1A, 2A, 3A, 3E, SL, CC, EC, 2S (received ${cls}).`,
      };
    }
    if (!VALID_AVAIL_QUOTAS.has(q)) {
      return {
        success: false,
        error: `Seat availability supports quotas GN, TQ, LD, SS (received ${q}).`,
      };
    }

    return runRailKitCall(apiKey, async () => {
      const avail = await getAvailability(trainNo, fromCode, toCode, normDate, cls, q);
      if (avail?.success && avail.data && !avail.data.fare) {
        const fareRes = await fareLookup(trainNo, fromCode, toCode, normDate, cls, q);
        if (fareRes?.success && fareRes.data) {
          avail.data.fare = fareRes.data;
        }
      }
      return avail;
    });
  },

  async getAlternateDateAvailability(
    trainNumber: string,
    fromStation: string,
    toStation: string,
    startDate: string,
    travelClass = '3A',
    quota = 'GN',
    apiKey?: string,
  ): Promise<RailKitResult> {
    const trainNo = normalizeTrainNumber(trainNumber);
    const fromCode = normalizeStationCode(fromStation);
    const toCode = normalizeStationCode(toStation);
    const baseDate = normalizeDateDDMMYYYY(startDate);
    const cls = normalizeTravelClass(travelClass);
    const q = normalizeQuota(quota);

    return runRailKitCall(apiKey, async () => {
      // Primary call often returns 4-6 consecutive days already
      const primary = await getAvailability(trainNo, fromCode, toCode, baseDate, cls, q);
      if (!primary?.success) return primary;

      const entries: Array<Record<string, unknown>> = Array.isArray(primary.data?.availability)
        ? [...primary.data.availability]
        : [];
      const seenDates = new Set(entries.map((e) => String(e.date ?? '')));

      // If fewer than 4 dates returned, query +3 days ahead to expand window
      if (entries.length < 4) {
        const nextDate = addDaysDDMMYYYY(baseDate, 3);
        const secondary = await getAvailability(trainNo, fromCode, toCode, nextDate, cls, q);
        if (secondary?.success && Array.isArray(secondary.data?.availability)) {
          for (const item of secondary.data.availability) {
            const d = String(item.date ?? '');
            if (d && !seenDates.has(d)) {
              seenDates.add(d);
              entries.push(item);
            }
          }
        }
      }

      return {
        success: true,
        data: {
          train: primary.data?.train,
          fare: primary.data?.fare,
          availability: entries,
        },
      };
    });
  },

  async getFareBreakdown(
    trainNumber: string,
    fromStation: string,
    toStation: string,
    date: string,
    travelClass = '3A',
    quota = 'GN',
    apiKey?: string,
  ): Promise<RailKitResult> {
    const trainNo = normalizeTrainNumber(trainNumber);
    const fromCode = normalizeStationCode(fromStation);
    const toCode = normalizeStationCode(toStation);
    const normDate = normalizeDateDDMMYYYY(date);
    const cls = normalizeTravelClass(travelClass);
    const q = normalizeQuota(quota);

    if (!VALID_FARE_CLASSES.has(cls)) {
      return { success: false, error: `Unsupported fare class: ${cls}` };
    }
    if (!VALID_FARE_QUOTAS.has(q)) {
      return { success: false, error: `Unsupported fare quota: ${q}` };
    }

    return runRailKitCall(apiKey, () => fareLookup(trainNo, fromCode, toCode, normDate, cls, q));
  },

  async getTrainDelayHistory(trainNumber: string, apiKey?: string): Promise<RailKitResult> {
    const trainNo = normalizeTrainNumber(trainNumber);
    return runRailKitCall(apiKey, () => getTrainDelays(trainNo));
  },

  async getTrainInfo(trainNumber: string, apiKey?: string): Promise<RailKitResult> {
    const trainNo = normalizeTrainNumber(trainNumber);
    return runRailKitCall(apiKey, () => getTrainInfo(trainNo));
  },

  async checkPNR(pnr: string, apiKey?: string): Promise<RailKitResult> {
    const cleanPnr = pnr.replace(/\D/g, '');
    if (cleanPnr.length !== 10) {
      return { success: false, error: 'PNR number must be exactly 10 digits.' };
    }
    return runRailKitCall(apiKey, () => checkPNRStatus(cleanPnr));
  },

  async trackTrainLive(trainNumber: string, date?: string, apiKey?: string): Promise<RailKitResult> {
    const trainNo = normalizeTrainNumber(trainNumber);
    const normDate = normalizeDateDDMMYYYY(date);
    return runRailKitCall(apiKey, async () => {
      const v1 = await trackTrain(trainNo, normDate);
      if (v1?.success) return v1;
      return trackTrainV2(trainNo, normDate);
    });
  },

  async searchTrains(query: string, apiKey?: string): Promise<RailKitResult> {
    const trimmed = query.trim();
    if (!trimmed) return { success: false, error: 'Train search query cannot be empty.' };
    return runRailKitCall(apiKey, () => {
      if (/^\d{2,5}$/.test(trimmed)) {
        return trainByNumber(trimmed);
      }
      return trainsByName(trimmed);
    });
  },

  async getCancelledTrains(apiKey?: string): Promise<RailKitResult> {
    return runRailKitCall(apiKey, () => cancelList());
  },
};

/**
 * Gemini Function Declarations matching prompt.txt workflow + RailKit capabilities.
 */
export const railguideFunctionDeclarations: FunctionDeclaration[] = [
  {
    name: 'search_stations',
    description:
      'Find Indian Railways station codes and official station names by partial city or station name (e.g., "Delhi", "Mumbai", "Bengaluru", "Howrah"). Use this to resolve station codes or identify multiple major stations in a city.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'City or station name (at least 2 characters) or station code.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_trains_between_stations',
    description:
      'Search all direct trains running between an origin station code and destination station code for a travel date.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        from_station: {
          type: Type.STRING,
          description: 'Origin station code (1-5 uppercase letters, e.g., NDLS, HWH, CSMT).',
        },
        to_station: {
          type: Type.STRING,
          description: 'Destination station code (1-5 uppercase letters, e.g., BCT, MMCT, SBC).',
        },
        date: {
          type: Type.STRING,
          description: 'Travel date in YYYY-MM-DD or DD-MM-YYYY format (e.g., 2026-12-20 or 20-12-2026).',
        },
      },
      required: ['from_station', 'to_station', 'date'],
    },
  },
  {
    name: 'check_seat_availability',
    description:
      'Check live seat availability, waitlist status/numbers, confirmation prediction, and fare breakdown for a specific train, route, date, travel class, and quota.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        train_number: {
          type: Type.STRING,
          description: '5-digit Indian Railways train number (e.g., 12952).',
        },
        from_station: {
          type: Type.STRING,
          description: 'Boarding station code (e.g., NDLS).',
        },
        to_station: {
          type: Type.STRING,
          description: 'Destination station code (e.g., MMCT or BCT).',
        },
        date: {
          type: Type.STRING,
          description: 'Journey date in YYYY-MM-DD or DD-MM-YYYY format.',
        },
        travel_class: {
          type: Type.STRING,
          description: 'Coach class code: 1A, 2A, 3A, 3E, SL, CC, EC, or 2S. Defaults to 3A if unspecified.',
        },
        quota: {
          type: Type.STRING,
          description: 'Booking quota code: GN (General), TQ (Tatkal), LD (Ladies), SS (Senior Citizen). Defaults to GN.',
        },
      },
      required: ['train_number', 'from_station', 'to_station', 'date', 'travel_class', 'quota'],
    },
  },
  {
    name: 'get_alternate_date_availability',
    description:
      'Check seat availability across multiple nearby travel dates when the requested date is waitlisted or Regret.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        train_number: {
          type: Type.STRING,
          description: '5-digit train number.',
        },
        from_station: {
          type: Type.STRING,
          description: 'Origin station code.',
        },
        to_station: {
          type: Type.STRING,
          description: 'Destination station code.',
        },
        start_date: {
          type: Type.STRING,
          description: 'Requested date in YYYY-MM-DD or DD-MM-YYYY format.',
        },
        travel_class: {
          type: Type.STRING,
          description: 'Coach class code (1A, 2A, 3A, 3E, SL, CC, EC, 2S).',
        },
        quota: {
          type: Type.STRING,
          description: 'Quota code (GN, TQ, LD, SS).',
        },
      },
      required: ['train_number', 'from_station', 'to_station', 'start_date', 'travel_class', 'quota'],
    },
  },
  {
    name: 'get_train_delay_history',
    description:
      'Get 3-month historical punctuality and average arrival/departure delay metrics for a train.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        train_number: {
          type: Type.STRING,
          description: '5-digit train number.',
        },
      },
      required: ['train_number'],
    },
  },
  {
    name: 'get_train_schedule',
    description:
      'Get full route, stoppages, arrival/departure timings, and running days for a 5-digit train number.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        train_number: {
          type: Type.STRING,
          description: '5-digit train number.',
        },
      },
      required: ['train_number'],
    },
  },
  {
    name: 'check_pnr_status',
    description:
      'Check live PNR status, chart preparation status, and passenger booking vs current status for a 10-digit PNR number.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pnr: {
          type: Type.STRING,
          description: 'Exactly 10-digit PNR number.',
        },
      },
      required: ['pnr'],
    },
  },
  {
    name: 'track_live_train',
    description:
      'Get real-time live running status, current station, delay minutes, and timeline for a train on today or up to 5 days ago.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        train_number: {
          type: Type.STRING,
          description: '5-digit train number.',
        },
        date: {
          type: Type.STRING,
          description: 'Journey start date in DD-MM-YYYY format (today through 5 days ago).',
        },
      },
      required: ['train_number', 'date'],
    },
  },
  {
    name: 'get_live_station_board',
    description:
      'Get upcoming trains arriving or departing at a station within the next 2, 4, or 8 hours.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        station_code: {
          type: Type.STRING,
          description: 'Station code (e.g., NDLS, HWH).',
        },
        hours: {
          type: Type.NUMBER,
          description: 'Window in hours: 2, 4, or 8.',
        },
      },
      required: ['station_code'],
    },
  },
  {
    name: 'get_fare_breakdown',
    description:
      'Look up detailed fare breakdown (base fare, reservation, superfast, catering, GST, total fare) for a train, route, class, and quota.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        train_number: {
          type: Type.STRING,
          description: '5-digit train number.',
        },
        from_station: {
          type: Type.STRING,
          description: 'Origin station code.',
        },
        to_station: {
          type: Type.STRING,
          description: 'Destination station code.',
        },
        date: {
          type: Type.STRING,
          description: 'Date in DD-MM-YYYY format.',
        },
        travel_class: {
          type: Type.STRING,
          description: 'Class code (e.g., 1A, 2A, 3A, 3E, SL, CC, EC, 2S).',
        },
        quota: {
          type: Type.STRING,
          description: 'Quota code (e.g., GN, TQ, LD, SS).',
        },
      },
      required: ['train_number', 'from_station', 'to_station', 'date', 'travel_class', 'quota'],
    },
  },
];

export interface ExecutedToolResult {
  toolName: string;
  label: string;
  result: RailKitResult;
}

/**
 * Executes a Gemini-requested tool call against RailKit and produces a human-friendly step label.
 */
export async function executeRailGuideTool(
  name: string,
  args: Record<string, unknown>,
  railkitApiKey?: string,
): Promise<ExecutedToolResult> {
  const str = (key: string, fallback = '') => String(args[key] ?? fallback).trim();

  switch (name) {
    case 'search_stations': {
      const query = str('query');
      const result = await railkitService.searchStations(query, railkitApiKey);
      return {
        toolName: name,
        label: `Looking up stations matching "${query}"`,
        result,
      };
    }

    case 'search_trains_between_stations': {
      const from = str('from_station').toUpperCase();
      const to = str('to_station').toUpperCase();
      const date = normalizeDateDDMMYYYY(str('date'));
      const result = await railkitService.searchTrainsBetweenStations(from, to, date, railkitApiKey);
      return {
        toolName: name,
        label: `Searching direct trains ${from} → ${to} on ${date}`,
        result,
      };
    }

    case 'check_seat_availability': {
      const trainNo = str('train_number');
      const from = str('from_station').toUpperCase();
      const to = str('to_station').toUpperCase();
      const date = normalizeDateDDMMYYYY(str('date'));
      const travelClass = normalizeTravelClass(str('travel_class', '3A'));
      const quota = normalizeQuota(str('quota', 'GN'));
      const result = await railkitService.checkSeatAvailability(
        trainNo,
        from,
        to,
        date,
        travelClass,
        quota,
        railkitApiKey,
      );
      return {
        toolName: name,
        label: `Checking ${travelClass} (${quota}) availability for #${trainNo} on ${date}`,
        result,
      };
    }

    case 'get_alternate_date_availability': {
      const trainNo = str('train_number');
      const from = str('from_station').toUpperCase();
      const to = str('to_station').toUpperCase();
      const startDate = normalizeDateDDMMYYYY(str('start_date'));
      const travelClass = normalizeTravelClass(str('travel_class', '3A'));
      const quota = normalizeQuota(str('quota', 'GN'));
      const result = await railkitService.getAlternateDateAvailability(
        trainNo,
        from,
        to,
        startDate,
        travelClass,
        quota,
        railkitApiKey,
      );
      return {
        toolName: name,
        label: `Checking nearby travel dates for #${trainNo} (${travelClass})`,
        result,
      };
    }

    case 'get_train_delay_history': {
      const trainNo = str('train_number');
      const result = await railkitService.getTrainDelayHistory(trainNo, railkitApiKey);
      return {
        toolName: name,
        label: `Checking 3-month punctuality history for #${trainNo}`,
        result,
      };
    }

    case 'get_train_schedule': {
      const trainNo = str('train_number');
      const result = await railkitService.getTrainInfo(trainNo, railkitApiKey);
      return {
        toolName: name,
        label: `Fetching route & schedule for #${trainNo}`,
        result,
      };
    }

    case 'check_pnr_status': {
      const pnr = str('pnr');
      const result = await railkitService.checkPNR(pnr, railkitApiKey);
      return {
        toolName: name,
        label: `Checking PNR status for ${pnr}`,
        result,
      };
    }

    case 'track_live_train': {
      const trainNo = str('train_number');
      const date = normalizeDateDDMMYYYY(str('date'));
      const result = await railkitService.trackTrainLive(trainNo, date, railkitApiKey);
      return {
        toolName: name,
        label: `Tracking live running status for #${trainNo}`,
        result,
      };
    }

    case 'get_live_station_board': {
      const stn = str('station_code').toUpperCase();
      const rawHrs = Number(args.hours ?? 2);
      const hrs: 2 | 4 | 8 = rawHrs === 8 ? 8 : rawHrs === 4 ? 4 : 2;
      const result = await railkitService.liveAtStation(stn, hrs, railkitApiKey);
      return {
        toolName: name,
        label: `Checking live station board at ${stn} (next ${hrs} hrs)`,
        result,
      };
    }

    case 'get_fare_breakdown': {
      const trainNo = str('train_number');
      const from = str('from_station').toUpperCase();
      const to = str('to_station').toUpperCase();
      const date = normalizeDateDDMMYYYY(str('date'));
      const travelClass = normalizeTravelClass(str('travel_class', '3A'));
      const quota = normalizeQuota(str('quota', 'GN'));
      const result = await railkitService.getFareBreakdown(
        trainNo,
        from,
        to,
        date,
        travelClass,
        quota,
        railkitApiKey,
      );
      return {
        toolName: name,
        label: `Fetching ${travelClass} fare breakdown for #${trainNo}`,
        result,
      };
    }

    default:
      return {
        toolName: name,
        label: 'Checking train records',
        result: { success: false, error: 'Unsupported lookup operation.' },
      };
  }
}
