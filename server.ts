import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  mapGeminiError,
  runAnalyzeIssue,
  runChat,
  runFindDuplicates,
  runStationInsights,
} from './api/_lib/gemini.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'MetroSetu API',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const data = await runChat((req.body ?? {}) as Record<string, unknown>);
      return res.json(data);
    } catch (error) {
      const mapped = mapGeminiError(error, 'Could not complete your assistant request. Please try again.');
      return res.status(mapped.statusCode).json({ error: mapped.message });
    }
  });

  app.post('/api/analyze-issue', async (req: Request, res: Response) => {
    try {
      const data = await runAnalyzeIssue((req.body ?? {}) as Record<string, unknown>);
      return res.json(data);
    } catch (error) {
      const mapped = mapGeminiError(error, 'Could not analyze the issue with Gemini. Please try again.');
      return res.status(mapped.statusCode).json({ error: mapped.message });
    }
  });

  app.post('/api/find-duplicates', async (req: Request, res: Response) => {
    try {
      const data = await runFindDuplicates((req.body ?? {}) as Record<string, unknown>);
      return res.json(data);
    } catch (error) {
      const mapped = mapGeminiError(error, 'Could not complete duplicate scan.');
      return res.status(mapped.statusCode).json({ error: mapped.message });
    }
  });

  app.post('/api/station-insights', async (req: Request, res: Response) => {
    try {
      const data = await runStationInsights((req.body ?? {}) as Record<string, unknown>);
      return res.json(data);
    } catch (error) {
      const mapped = mapGeminiError(error, 'Could not generate station insights.');
      return res.status(mapped.statusCode).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MetroSetu local server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MetroSetu server:', err);
  process.exit(1);
});
