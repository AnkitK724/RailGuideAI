export interface WaitlistInfo {
  code: string;
  label: string;
  likelihood: 'Confirmed' | 'High' | 'Moderate' | 'Low' | 'Waitlist' | 'Unavailable';
  tone: 'emerald' | 'amber' | 'orange' | 'rose' | 'slate';
  explanation: string;
}

export function classifyStatusText(raw?: string): WaitlistInfo {
  const text = (raw || '').toUpperCase().trim();

  if (text.includes('CNF') || text.includes('AVAILABLE') || text.includes('CURR_AVBL')) {
    return {
      code: 'CNF / AVL',
      label: 'Available / Confirmed',
      likelihood: 'Confirmed',
      tone: 'emerald',
      explanation: 'Confirmed berth or seat available at booking time.',
    };
  }

  if (text.includes('RAC')) {
    return {
      code: 'RAC',
      label: 'Reservation Against Cancellation',
      likelihood: 'High',
      tone: 'emerald',
      explanation: 'Guaranteed boarding (shared seat); very high chance of upgrading to a full berth before charting.',
    };
  }

  if (text.includes('GNWL')) {
    return {
      code: 'GNWL',
      label: 'General Waitlist',
      likelihood: 'High',
      tone: 'amber',
      explanation: 'Highest chance of confirmation among waitlists; clears from origin-to-destination quota cancellations.',
    };
  }

  if (text.includes('RLWL')) {
    return {
      code: 'RLWL',
      label: 'Remote Location Waitlist',
      likelihood: 'Moderate',
      tone: 'orange',
      explanation: 'Moderate to lower confirmation chance; depends on cancellations from intermediate station quotas.',
    };
  }

  if (text.includes('PQWL')) {
    return {
      code: 'PQWL',
      label: 'Pooled Quota Waitlist',
      likelihood: 'Low',
      tone: 'rose',
      explanation: 'Lowest confirmation chance; shared pooled quota across several smaller stations.',
    };
  }

  if (text.includes('TQWL') || text.includes('CKWL')) {
    return {
      code: 'TQWL',
      label: 'Tatkal Waitlist',
      likelihood: 'Low',
      tone: 'rose',
      explanation: 'Clears only when other Tatkal passengers cancel; generally low confirmation probability.',
    };
  }

  if (text.includes('REGRET') || text.includes('NOT AVAILABLE')) {
    return {
      code: 'REGRET',
      label: 'No More Bookings',
      likelihood: 'Unavailable',
      tone: 'slate',
      explanation: 'Waitlist limit reached for this train/class/date. Try nearby dates, another class, or alternate trains.',
    };
  }

  if (text.includes('WL')) {
    return {
      code: 'WL',
      label: 'Waitlist',
      likelihood: 'Waitlist',
      tone: 'amber',
      explanation: 'Waitlisted ticket; confirmation depends on cancellations and quota type (estimates are not guarantees).',
    };
  }

  return {
    code: text || 'STATUS',
    label: raw || 'Status Check',
    likelihood: 'Waitlist',
    tone: 'slate',
    explanation: 'Check official IRCTC status before booking.',
  };
}

export function isoToDDMMYYYY(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export function todayISO(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return parts;
}

export function addDaysISO(isoDate: string, days: number): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const MULTI_STATION_HUBS: Array<{
  city: string;
  stations: Array<{ code: string; name: string }>;
}> = [
  {
    city: 'Delhi NCR',
    stations: [
      { code: 'NDLS', name: 'New Delhi' },
      { code: 'NZM', name: 'Hazrat Nizamuddin' },
      { code: 'DLI', name: 'Old Delhi' },
      { code: 'ANVT', name: 'Anand Vihar Terminal' },
    ],
  },
  {
    city: 'Mumbai',
    stations: [
      { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj T.' },
      { code: 'MMCT', name: 'Mumbai Central (BCT)' },
      { code: 'LTT', name: 'Lokmanya Tilak T.' },
      { code: 'BDTS', name: 'Bandra Terminus' },
    ],
  },
  {
    city: 'Kolkata',
    stations: [
      { code: 'HWH', name: 'Howrah Jn' },
      { code: 'SDAH', name: 'Sealdah' },
      { code: 'KOAA', name: 'Kolkata' },
      { code: 'SHM', name: 'Shalimar' },
    ],
  },
  {
    city: 'Bengaluru',
    stations: [
      { code: 'SBC', name: 'KSR Bengaluru' },
      { code: 'YPR', name: 'Yesvantpur Jn' },
      { code: 'SMVB', name: 'SMVT Bengaluru' },
    ],
  },
  {
    city: 'Chennai',
    stations: [
      { code: 'MAS', name: 'MGR Chennai Central' },
      { code: 'MS', name: 'Chennai Egmore' },
      { code: 'TBM', name: 'Tambaram' },
    ],
  },
];
