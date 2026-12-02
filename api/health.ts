import { sendJson, ServerlessRequest, ServerlessResponse } from './_lib/http.js';

export default function handler(req: ServerlessRequest, res: ServerlessResponse): void {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  sendJson(res, 200, {
    status: 'ok',
    service: 'MetroSetu Serverless API',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
}
