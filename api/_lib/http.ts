import type { IncomingMessage, ServerResponse } from 'http';
import { mapGeminiError } from './gemini.js';

export type ServerlessRequest = IncomingMessage & {
  body?: unknown;
  method?: string;
};

export type ServerlessResponse = ServerResponse & {
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
};

export function sendJson(res: ServerlessResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export async function readJsonBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const maxBytes = 4_500_000;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        reject(new Error('Request payload exceeds maximum allowed size.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

export function createPostHandler(
  fn: (body: Record<string, unknown>) => Promise<unknown>,
  fallbackErrorMessage: string
) {
  return async function handler(req: ServerlessRequest, res: ServerlessResponse): Promise<void> {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
      return;
    }

    try {
      const body = await readJsonBody(req);
      const result = await fn(body);
      sendJson(res, 200, result);
    } catch (error) {
      const mapped = mapGeminiError(error, fallbackErrorMessage);
      sendJson(res, mapped.statusCode, { error: mapped.message });
    }
  };
}
