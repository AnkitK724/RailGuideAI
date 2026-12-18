import fs from 'node:fs';
import path from 'node:path';
import { Content, GoogleGenAI, Part } from '@google/genai';
import {
  executeRailGuideTool,
  getTodayISTInfo,
  railguideFunctionDeclarations,
} from './railkitTools.js';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentProgressEvent {
  type: 'status' | 'step' | 'done' | 'error';
  message?: string;
  step?: { label: string; ok: boolean };
  reply?: string;
  steps?: Array<{ label: string; ok: boolean }>;
  model?: string;
}

const PROMPT_PATH = path.resolve(process.cwd(), 'prompt.txt');

function loadPromptInstructions(): string {
  try {
    if (fs.existsSync(PROMPT_PATH)) {
      return fs.readFileSync(PROMPT_PATH, 'utf-8').trim();
    }
  } catch {
    // Fallback below if prompt.txt cannot be read
  }
  return 'You are RailGuide AI, a smart, helpful, and reliable train travel assistant specializing in Indian Railways route analysis, seat availability, and waitlist guidance.';
}

function buildSystemInstruction(): string {
  const basePrompt = loadPromptInstructions();
  const today = getTodayISTInfo();

  return `${basePrompt}

### Runtime Context & Execution Notes
- Current IST Date: ${today.readable} (${today.weekday})
  - Today ("aaj" / "today"): \`${today.isoToday}\` (or \`${today.ddmmyyyy}\`)
  - Tomorrow ("kal" / "kl" / "tomorrow"): \`${today.isoTomorrow}\` (or \`${today.ddmmyyyyTomorrow}\`)
  - Day after tomorrow ("parso" / "prs" / "day after tomorrow"): \`${today.isoDayAfter}\` (or \`${today.ddmmyyyyDayAfter}\`)
- Always decode multilingual, Hinglish, Tanglish, Devanagari/Gurmukhi, or typo-heavy user inputs into clean standardized station codes, class codes, quota codes, and \`YYYY-MM-DD\` (or \`DD-MM-YYYY\`) dates before calling any tool. Never pass slang or non-English station names to tools.
- Reply in the **same language and script style** the user wrote in (e.g., Hinglish for Hinglish, Hindi Devanagari for Devanagari, Punjabi for Punjabi, English for English), while keeping official train numbers, station codes (\`ASR\`, \`NDLS\`, \`MMCT\`), class codes (\`3A\`, \`2A\`, \`SL\`, \`CC\`), and waitlist codes (\`GNWL\`, \`RLWL\`, \`PQWL\`, \`TQWL\`) in standard uppercase format.
- When a city has multiple major railway stations (e.g., Delhi: NDLS, DLI, NZM, ANVT; Mumbai: CSMT, MMCT/BCT, LTT, BDTS, DR; Kolkata: HWH, SDAH, KOAA, SHM; Bengaluru: SBC, YPR, SMVB, KJM; Chennai: MAS, MS, TBM; Hyderabad: SC, HYB, KCG), either clarify with the user or check the main terminal stations so no key train is missed.
- If the user provides a PNR number (10 digits), live train tracking request (train number + optional date), or live station board request, fulfill it directly via tools without unnecessarily demanding origin/destination.
- For train route / seat searches: if origin, destination, or travel date is missing, ask a brief, polite follow-up question in the user's language BEFORE calling route/availability tools.
- If a user specifies a route and date without a class or quota, default to checking popular classes (such as \`3A\` and \`SL\`, or \`CC\` for day trains) under \`GN\` (General) quota, and mention what you assumed.
- **CRITICAL PRIVACY & FORMATTING RULE:** Never mention backend tool/function names (do NOT write \`search_trains_between_stations\`, \`check_seat_availability\`, \`railkit\`, etc.), API endpoints, or raw JSON/stack errors in your reply to the traveler. If a lookup fails or returns no data, state politely in the user's language that live railway data for that request is temporarily unavailable or no direct trains were found.
- Always highlight **Top Recommendation** first, followed by a concise Markdown table or bullet list when comparing 2+ trains, clearly explain waitlist types (\`GNWL\`, \`RLWL\`, \`PQWL\`, \`TQWL\`) whenever present, remind travelers that waitlist confirmation chances are estimates, and end with a short disclaimer in the user's language to verify final availability and book through official IRCTC channels.`;
}

export async function runRailGuideAgent(options: {
  message: string;
  history?: ChatTurn[];
  geminiApiKey?: string;
  railkitApiKey?: string;
  model?: string;
  onProgress?: (event: AgentProgressEvent) => void;
}): Promise<{
  reply: string;
  steps: Array<{ label: string; ok: boolean }>;
  model: string;
}> {
  const geminiKey = (options.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!geminiKey) {
    throw new Error('Gemini API key is not configured. Please add GEMINI_API_KEY in .env or Settings.');
  }

  const railkitKey = (options.railkitApiKey || process.env.RAILKIT_API_KEY || '').trim();
  if (!railkitKey) {
    throw new Error('RailKit API key is not configured. Please add RAILKIT_API_KEY in .env or Settings.');
  }

  const model = (options.model || process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
  const ai = new GoogleGenAI({ vertexai: false, apiKey: geminiKey });

  const contents: Content[] = [];
  if (Array.isArray(options.history)) {
    for (const turn of options.history.slice(-14)) {
      if (!turn.content?.trim()) continue;
      contents.push({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      });
    }
  }
  contents.push({
    role: 'user',
    parts: [{ text: options.message }],
  });

  const systemInstruction = buildSystemInstruction();
  const executedSteps: Array<{ label: string; ok: boolean }> = [];
  const MAX_TOOL_ROUNDS = 8;

  options.onProgress?.({ type: 'status', message: 'Understanding your travel request...' });

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        temperature: 0.2,
        tools: [{ functionDeclarations: railguideFunctionDeclarations }],
      },
    });

    const candidateContent = response.candidates?.[0]?.content;
    if (candidateContent) {
      contents.push(candidateContent);
    }

    const functionCalls = response.functionCalls;
    if (!functionCalls || functionCalls.length === 0) {
      const reply = (response.text || '').trim();
      if (!reply) {
        return {
          reply:
            'I could not generate a complete response right now. Please try rephrasing your train query with origin, destination, and travel date.\n\n*Disclaimer: Please verify final seat availability and book tickets through official IRCTC channels.*',
          steps: executedSteps,
          model,
        };
      }
      return { reply, steps: executedSteps, model };
    }

    // Execute all requested tool calls for this round in parallel
    const responseParts: Part[] = await Promise.all(
      functionCalls.map(async (fc) => {
        const fnName = fc.name ?? 'unknown_tool';
        const args = (fc.args ?? {}) as Record<string, unknown>;
        const executed = await executeRailGuideTool(fnName, args, railkitKey);

        const stepSummary = {
          label: executed.label,
          ok: executed.result.success,
        };
        executedSteps.push(stepSummary);
        options.onProgress?.({
          type: 'step',
          message: executed.label,
          step: stepSummary,
        });

        return {
          functionResponse: {
            name: fnName,
            response: executed.result as unknown as Record<string, unknown>,
          },
        } satisfies Part;
      }),
    );

    contents.push({
      role: 'user',
      parts: responseParts,
    });

    options.onProgress?.({ type: 'status', message: 'Analyzing live train options and availability...' });
  }

  // Final synthesis pass if max tool rounds reached
  const finalResponse = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
      temperature: 0.2,
    },
  });

  const finalReply =
    (finalResponse.text || '').trim() ||
    'Live lookups completed, but I could not summarize the results cleanly. Please narrow your query to a specific route and date.\n\n*Disclaimer: Please verify final availability and book tickets through official IRCTC channels.*';

  return {
    reply: finalReply,
    steps: executedSteps,
    model,
  };
}
