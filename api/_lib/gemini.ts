import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { PUNE_METRO_GENERAL_INFO, PUNE_METRO_STATIONS } from '../../src/data/puneMetroData.js';
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES, LanguageCode } from '../../src/types/metro.js';

const GEMINI_MODEL = 'gemini-4-hydrogen';

export class ApiServiceError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ApiServiceError(
      503,
      'Gemini AI service is not configured yet. Set GEMINI_API_KEY in server environment variables.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildStationContextString(): string {
  const stationLines = PUNE_METRO_STATIONS.map(
    (s) =>
      `- ${s.name} (${s.line}, ${s.stationType}): Facilities: ${s.facilities.join(', ')}. Accessibility: ${s.accessibilityNotes}. Landmarks: ${s.landmarks.join(', ')}. Hours: ${s.firstTrain}–${s.lastTrain}. Parking: ${s.parkingAvailable ? 'Yes' : 'No'}. Feeder: ${s.feederService}.`
  ).join('\n');

  return `
PUNE METRO VERIFIED PROTOTYPE KNOWLEDGE BASE:
General Operations:
- Operating Hours: ${PUNE_METRO_GENERAL_INFO.operatingHours}
- Train Frequency: ${PUNE_METRO_GENERAL_INFO.frequency}
- Ticketing & Cards: ${PUNE_METRO_GENERAL_INFO.ticketing}
- Accessibility: ${PUNE_METRO_GENERAL_INFO.accessibility}
- Safety & Helpline: ${PUNE_METRO_GENERAL_INFO.safetyAndHelpline}
- Central Interchange: ${PUNE_METRO_GENERAL_INFO.interchange}

Stations:
${stationLines}
`.trim();
}

function mapLanguageName(lang: LanguageCode): string {
  if (lang === 'hi') return 'Hindi (Devanagari script)';
  if (lang === 'mr') return 'Marathi (Devanagari script)';
  return 'English';
}

export function mapGeminiError(error: unknown, fallbackMessage: string): ApiServiceError {
  if (error instanceof ApiServiceError) {
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error('[MetroSetu Gemini Error]:', message);

  if (message.includes('GEMINI_API_KEY')) {
    return new ApiServiceError(
      503,
      'Gemini AI service is waiting for GEMINI_API_KEY in server environment variables.'
    );
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return new ApiServiceError(
      429,
      'AI request quota reached temporarily. Please wait a moment and try again.'
    );
  }
  if (
    message.includes('PERMISSION_DENIED') ||
    message.includes('API_KEY_INVALID') ||
    message.includes('403') ||
    message.includes('400')
  ) {
    return new ApiServiceError(
      400,
      'Unable to authenticate with Gemini API. Please verify your server GEMINI_API_KEY.'
    );
  }

  return new ApiServiceError(500, fallbackMessage);
}

export async function runChat(body: Record<string, unknown>) {
  const { message, language = 'en', history = [], stationFocus } = body ?? {};
  if (typeof message !== 'string' || message.trim().length === 0 || message.length > 1500) {
    throw new ApiServiceError(400, 'Please enter a valid question (up to 1500 characters).');
  }
  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-8)
        .filter(
          (item): item is { role: 'user' | 'model'; text: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0
        )
        .map((item) => ({
          role: item.role,
          parts: [{ text: item.text.slice(0, 1200) }],
        }))
    : [];

  const ai = getGeminiClient();
  const stationFocusNote =
    typeof stationFocus === 'string' && stationFocus.trim()
      ? `\nPassenger currently selected station context: ${stationFocus.trim().slice(0, 100)}.`
      : '';

  const systemInstruction = `You are MetroSetu, a warm, helpful, and concise multilingual passenger assistant for Pune Metro.
Respond primarily in ${mapLanguageName(lang)} unless the passenger explicitly asks you to switch languages in their message.
Use ONLY the verified Pune Metro station and facility facts below when answering questions about stations, lifts, escalators, washrooms, interchanges, parking, feeder buses, timings, or ticketing.
If a passenger asks for live real-time train arrival countdowns, live fare tables not listed here, or official emergency intervention, clearly clarify that MetroSetu is an independent student prototype and guide them to official Pune Metro channels or helpline 1800-270-5501.
Keep responses clear, structured with short bullet points when listing facilities, and easy to read on a mobile screen.

${buildStationContextString()}${stationFocusNote}`;

  const contents = [
    ...safeHistory,
    {
      role: 'user' as const,
      parts: [{ text: message.trim() }],
    },
  ];

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const replyText = response.text?.trim();
  if (!replyText) {
    throw new ApiServiceError(502, 'Empty response received from Gemini assistant.');
  }

  return { reply: replyText, language: lang };
}

export async function runAnalyzeIssue(body: Record<string, unknown>) {
  const { description, station, language = 'en', imageBase64, imageMimeType } = body ?? {};
  if (typeof description !== 'string' || description.trim().length < 5 || description.length > 2000) {
    throw new ApiServiceError(
      400,
      'Please describe the issue in at least 5 characters (max 2000).'
    );
  }
  if (typeof station !== 'string' || station.trim().length < 2 || station.length > 100) {
    throw new ApiServiceError(400, 'Please select a valid Pune Metro station.');
  }

  const lang: LanguageCode = language === 'hi' || language === 'mr' ? language : 'en';
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (typeof imageBase64 === 'string' && imageBase64.trim().length > 0) {
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const mime =
      typeof imageMimeType === 'string' && allowedMimeTypes.includes(imageMimeType)
        ? imageMimeType
        : 'image/jpeg';

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    if (cleanBase64.length > 4_000_000) {
      throw new ApiServiceError(400, 'Uploaded image is too large. Please keep it under 3 MB.');
    }
    parts.push({
      inlineData: {
        mimeType: mime,
        data: cleanBase64,
      },
    });
  }

  parts.push({
    text: `Analyze this Pune Metro passenger issue report for station "${station.trim()}".
Passenger preferred language: ${mapLanguageName(lang)}.
Passenger description: "${description.trim()}"

Examine both the description and any attached station photograph carefully. Return structured triage metadata for the passenger to review before submission.`,
  });

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: { parts },
    config: {
      systemInstruction: `You are MetroSetu's civic infrastructure triage engine for Pune Metro stations.
Analyze passenger text (in English, Hindi, or Marathi) and any uploaded station photo.
- "summary": clear, factual 1-2 sentence English operational summary for station engineers.
- "localizedNote": 1-sentence friendly confirmation note in ${mapLanguageName(lang)} summarizing what was detected.
- "suggestedCategory": MUST be exact string from [${ISSUE_CATEGORIES.join(', ')}].
- "suggestedPriority": MUST be exact string from [${ISSUE_PRIORITIES.join(', ')}]. Assign Critical for immediate physical hazards, blocked emergency exits, electrical hazards, or stranded lift passengers; High for non-working lifts/escalators affecting accessibility or AFC gate failures; Medium for signage/cleanliness/comfort; Low for minor cosmetic issues.
- "safetyImplication": concise statement of passenger safety or accessibility impact (e.g., wheelchair access disruption, slip hazard, crowd bottleneck).
- "keywords": 3 to 6 short lowercase/title-case keywords.`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          localizedNote: { type: Type.STRING },
          suggestedCategory: { type: Type.STRING, enum: [...ISSUE_CATEGORIES] },
          suggestedPriority: { type: Type.STRING, enum: [...ISSUE_PRIORITIES] },
          safetyImplication: { type: Type.STRING },
          keywords: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'summary',
          'localizedNote',
          'suggestedCategory',
          'suggestedPriority',
          'safetyImplication',
          'keywords',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return {
    summary: String(parsed.summary || '').slice(0, 600),
    localizedNote: String(parsed.localizedNote || '').slice(0, 400),
    suggestedCategory: ISSUE_CATEGORIES.includes(parsed.suggestedCategory)
      ? parsed.suggestedCategory
      : 'Other',
    suggestedPriority: ISSUE_PRIORITIES.includes(parsed.suggestedPriority)
      ? parsed.suggestedPriority
      : 'Medium',
    safetyImplication: String(
      parsed.safetyImplication || 'No immediate safety hazard noted.'
    ).slice(0, 400),
    keywords: Array.isArray(parsed.keywords)
      ? parsed.keywords.slice(0, 6).map((k: unknown) => String(k).slice(0, 40))
      : [],
  };
}

export async function runFindDuplicates(body: Record<string, unknown>) {
  const { reports } = body ?? {};
  if (!Array.isArray(reports) || reports.length < 2) {
    return { clusters: [] };
  }

  const compactReports = reports.slice(0, 45).map((r) => {
    const rec = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    return {
      complaintId: String(rec.complaintId || '').slice(0, 32),
      station: String(rec.station || '').slice(0, 100),
      category: String(rec.category || '').slice(0, 80),
      priority: String(rec.priority || '').slice(0, 20),
      status: String(rec.status || '').slice(0, 30),
      summary: String(rec.aiSummary || rec.description || '').slice(0, 260),
    };
  });

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: `Identify clusters of potentially duplicate or overlapping station issue reports from this list:\n${JSON.stringify(compactReports)}`,
    config: {
      systemInstruction: `You are an operations analyst for Pune Metro. Compare the provided station reports and identify groups that likely refer to the same underlying equipment fault, facility outage, or localized incident at the same or adjacent station.
Only return clusters with at least 1 duplicateComplaintId alongside a primaryComplaintId. Do not invent complaint IDs that are not in the input.`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          clusters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                primaryComplaintId: { type: Type.STRING },
                duplicateComplaintIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                station: { type: Type.STRING },
                reason: { type: Type.STRING },
                confidenceLabel: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                recommendedAction: { type: Type.STRING },
              },
              required: [
                'primaryComplaintId',
                'duplicateComplaintIds',
                'station',
                'reason',
                'confidenceLabel',
                'recommendedAction',
              ],
            },
          },
        },
        required: ['clusters'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{"clusters":[]}');
  return { clusters: Array.isArray(parsed.clusters) ? parsed.clusters : [] };
}

export async function runStationInsights(body: Record<string, unknown>) {
  const { reports } = body ?? {};
  if (!Array.isArray(reports) || reports.length === 0) {
    throw new ApiServiceError(400, 'At least one report is needed to generate insights.');
  }

  const compactReports = reports.slice(0, 60).map((r) => {
    const rec = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    return {
      complaintId: String(rec.complaintId || '').slice(0, 32),
      station: String(rec.station || '').slice(0, 100),
      line: String(rec.line || '').slice(0, 40),
      category: String(rec.category || '').slice(0, 80),
      priority: String(rec.priority || '').slice(0, 20),
      status: String(rec.status || '').slice(0, 30),
      summary: String(rec.aiSummary || rec.description || '').slice(0, 200),
    };
  });

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: `Generate operational station insights from these stored Pune Metro passenger reports:\n${JSON.stringify(compactReports)}`,
    config: {
      systemInstruction: `You are a civic transit operations advisor. Summarize patterns across stations, highlight accessibility or passenger safety risks, and suggest 3-4 concrete operational actions grounded strictly in the provided reports.`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: { type: Type.STRING },
          topHotspots: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                station: { type: Type.STRING },
                issueCount: { type: Type.INTEGER },
                focusArea: { type: Type.STRING },
              },
              required: ['station', 'issueCount', 'focusArea'],
            },
          },
          accessibilityAlert: { type: Type.STRING },
          recommendedActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['executiveSummary', 'topHotspots', 'accessibilityAlert', 'recommendedActions'],
      },
    },
  });

  return JSON.parse(response.text || '{}');
}
