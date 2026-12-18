import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { railkitService } from './railkitTools.js';
import { ChatTurn, runRailGuideAgent } from './railguideAgent.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

function getRequestKeys(req: Request) {
  const railkitApiKey =
    (req.header('x-railkit-key') || '').trim() ||
    (process.env.RAILKIT_API_KEY || '').trim() ||
    undefined;
  const geminiApiKey =
    (req.header('x-gemini-key') || '').trim() ||
    (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim() ||
    undefined;
  const model =
    (req.header('x-gemini-model') || '').trim() ||
    (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
  return { railkitApiKey, geminiApiKey, model };
}

function sendRailKitResponse(res: Response, result: { success: boolean; statusCode?: number; error?: string; data?: unknown }) {
  if (!result.success) {
    const code = result.statusCode && result.statusCode >= 400 ? result.statusCode : 400;
    return res.status(code).json(result);
  }
  return res.json(result);
}

app.get('/api/health', (req, res) => {
  const { railkitApiKey, geminiApiKey, model } = getRequestKeys(req);
  res.json({
    ok: true,
    railkitConfigured: Boolean(railkitApiKey),
    geminiConfigured: Boolean(geminiApiKey),
    model,
    envSource: {
      railkitFromEnv: Boolean(process.env.RAILKIT_API_KEY?.trim()),
      geminiFromEnv: Boolean((process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)?.trim()),
    },
  });
});

app.post('/api/config', (req, res) => {
  const { railkitApiKey, geminiApiKey, model, persistToEnv } = req.body as {
    railkitApiKey?: string;
    geminiApiKey?: string;
    model?: string;
    persistToEnv?: boolean;
  };

  if (typeof railkitApiKey === 'string' && railkitApiKey.trim()) {
    process.env.RAILKIT_API_KEY = railkitApiKey.trim();
  }
  if (typeof geminiApiKey === 'string' && geminiApiKey.trim()) {
    process.env.GEMINI_API_KEY = geminiApiKey.trim();
  }
  if (typeof model === 'string' && model.trim()) {
    process.env.GEMINI_MODEL = model.trim();
  }

  let persisted = false;
  if (persistToEnv) {
    try {
      const envPath = path.resolve(process.cwd(), '.env');
      const lines = [
        `RAILKIT_API_KEY=${process.env.RAILKIT_API_KEY || ''}`,
        `GEMINI_API_KEY=${process.env.GEMINI_API_KEY || ''}`,
        `GEMINI_MODEL=${process.env.GEMINI_MODEL || 'gemini-3.8-flash'}`,
        `PORT=${PORT}`,
      ];
      fs.writeFileSync(envPath, lines.join('\n') + '\n', 'utf-8');
      persisted = true;
    } catch {
      persisted = false;
    }
  }

  res.json({
    ok: true,
    persisted,
    railkitConfigured: Boolean(process.env.RAILKIT_API_KEY?.trim()),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  });
});

// AI Chat endpoint (standard JSON)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history, model: bodyModel } = req.body as {
      message?: string;
      history?: ChatTurn[];
      model?: string;
    };
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, error: 'Message is required.' });
    }
    const { railkitApiKey, geminiApiKey, model } = getRequestKeys(req);
    const result = await runRailGuideAgent({
      message: message.trim(),
      history,
      railkitApiKey,
      geminiApiKey,
      model: bodyModel?.trim() || model,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to process request right now.';
    return res.status(500).json({ success: false, error: message });
  }
});

// AI Chat endpoint with SSE live tool-progress streaming
app.post('/api/chat/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (payload: unknown) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const { message, history, model: bodyModel } = req.body as {
      message?: string;
      history?: ChatTurn[];
      model?: string;
    };
    if (!message || !message.trim()) {
      sendEvent({ type: 'error', message: 'Please enter a message.' });
      return res.end();
    }

    const { railkitApiKey, geminiApiKey, model } = getRequestKeys(req);
    const result = await runRailGuideAgent({
      message: message.trim(),
      history,
      railkitApiKey,
      geminiApiKey,
      model: bodyModel?.trim() || model,
      onProgress: (ev) => sendEvent(ev),
    });

    sendEvent({
      type: 'done',
      reply: result.reply,
      steps: result.steps,
      model: result.model,
    });
    return res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to complete AI request.';
    sendEvent({ type: 'error', message });
    return res.end();
  }
});

// Direct RailKit REST Endpoints for Visual Dashboard Tabs
app.get('/api/rail/stations/search', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const q = String(req.query.q || '');
  const result = await railkitService.searchStations(q, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/stations/:code', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const result = await railkitService.getStationByCode(req.params.code, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/stations/:code/live', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const rawHrs = Number(req.query.hrs || 2);
  const hrs: 2 | 4 | 8 = rawHrs === 8 ? 8 : rawHrs === 4 ? 4 : 2;
  const result = await railkitService.liveAtStation(req.params.code, hrs, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/stations/:code/amenities', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const result = await railkitService.getStationAmenities(req.params.code, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/trains/between', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const from = String(req.query.from || '');
  const to = String(req.query.to || '');
  const date = req.query.date ? String(req.query.date) : undefined;
  const result = await railkitService.searchTrainsBetweenStations(from, to, date, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/trains/search', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const q = String(req.query.q || '');
  const result = await railkitService.searchTrains(q, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/trains/:trainNo/availability', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const from = String(req.query.from || '');
  const to = String(req.query.to || '');
  const date = String(req.query.date || '');
  const travelClass = String(req.query.class || '3A');
  const quota = String(req.query.quota || 'GN');
  const alternate = req.query.alternate === 'true';

  const result = alternate
    ? await railkitService.getAlternateDateAvailability(
        req.params.trainNo,
        from,
        to,
        date,
        travelClass,
        quota,
        railkitApiKey,
      )
    : await railkitService.checkSeatAvailability(
        req.params.trainNo,
        from,
        to,
        date,
        travelClass,
        quota,
        railkitApiKey,
      );
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/trains/:trainNo/fare', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const from = String(req.query.from || '');
  const to = String(req.query.to || '');
  const date = String(req.query.date || '');
  const travelClass = String(req.query.class || '3A');
  const quota = String(req.query.quota || 'GN');
  const result = await railkitService.getFareBreakdown(
    req.params.trainNo,
    from,
    to,
    date,
    travelClass,
    quota,
    railkitApiKey,
  );
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/trains/:trainNo/delays', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const result = await railkitService.getTrainDelayHistory(req.params.trainNo, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/trains/:trainNo/info', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const result = await railkitService.getTrainInfo(req.params.trainNo, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/trains/:trainNo/live', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const date = req.query.date ? String(req.query.date) : undefined;
  const result = await railkitService.trackTrainLive(req.params.trainNo, date, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/pnr/:pnr', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const result = await railkitService.checkPNR(req.params.pnr, railkitApiKey);
  return sendRailKitResponse(res, result);
});

app.get('/api/rail/cancelled', async (req, res) => {
  const { railkitApiKey } = getRequestKeys(req);
  const result = await railkitService.getCancelledTrains(railkitApiKey);
  return sendRailKitResponse(res, result);
});

// Serve built frontend in production
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`RailGuide AI backend listening on http://localhost:${PORT}`);
});
