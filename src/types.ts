export type TabId = 'chat' | 'search' | 'pnr' | 'live';

export interface ApiKeysConfig {
  railkitApiKey: string;
  geminiApiKey: string;
  model: string;
}

export interface HealthStatus {
  ok: boolean;
  railkitConfigured: boolean;
  geminiConfigured: boolean;
  model: string;
  envSource?: {
    railkitFromEnv: boolean;
    geminiFromEnv: boolean;
  };
}

export interface ChatStep {
  label: string;
  ok: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: ChatStep[];
  model?: string;
  timestamp: string;
  error?: boolean;
}

export interface StationItem {
  code: string;
  name: string;
  lat?: number | null;
  lon?: number | null;
}

export interface TrainBetweenItem {
  train_no: string;
  train_name: string;
  source_stn_name?: string;
  source_stn_code?: string;
  dstn_stn_name?: string;
  dstn_stn_code?: string;
  from_stn_name: string;
  from_stn_code: string;
  to_stn_name: string;
  to_stn_code: string;
  from_time: string;
  to_time: string;
  travel_time: string;
  running_days: string;
  distance?: string | number;
  halts?: number;
  type?: string;
}

export interface AvailabilityEntry {
  date: string;
  status?: string;
  availabilityText?: string;
  prediction?: string;
  confirmProbability?: string;
}

export interface FareBreakdown {
  baseFare?: number;
  reservation?: number;
  reservationCharge?: number;
  superfast?: number;
  superfastCharge?: number;
  catering?: number;
  dynamicFare?: number;
  tatkalFare?: number;
  gst?: number;
  totalFare?: number;
  distance?: number;
}

export interface TrainAvailabilityData {
  train?: {
    trainNo?: string;
    trainName?: string;
    fromStationName?: string;
    toStationName?: string;
    from?: string;
    to?: string;
    travelClass?: string;
    quota?: string;
  };
  fare?: FareBreakdown;
  availability?: AvailabilityEntry[];
}

export interface TrainDelayData {
  trainNo: string;
  trainName?: string;
  period?: {
    fromDate: string;
    toDate: string;
  };
  summary?: {
    totalRuns?: number;
    averageDelayMinutes?: number | null;
    averageDestinationArrivalDelayMinutes?: number | null;
  };
  stations?: Array<{
    stationCode: string;
    stationName: string;
    arrival?: { averageDelayMinutes: number | null };
    departure?: { averageDelayMinutes: number | null };
  }>;
}

export interface PNRData {
  pnr: string;
  train?: {
    number?: string;
    name?: string;
  };
  journey?: {
    dateOfJourney?: string;
    class?: string;
    quota?: string;
    source?: { code?: string; name?: string };
    destination?: { code?: string; name?: string };
    boardingPoint?: { code?: string; name?: string };
    distance?: number;
    arrivalDate?: string;
  };
  chart?: {
    status?: string;
  };
  booking?: {
    fare?: number;
    ticketFare?: number;
    bookingDate?: string;
  };
  passengers?: Array<{
    serialNumber?: string;
    booking?: {
      status?: string;
      coach?: string | null;
      berthNo?: number | null;
      berthCode?: string | null;
      details?: string;
    };
    current?: {
      status?: string;
      coach?: string | null;
      berthNo?: number | null;
      berthCode?: string | null;
      details?: string;
    };
  }>;
}
