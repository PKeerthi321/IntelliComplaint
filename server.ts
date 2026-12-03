import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeComplaintWithGemini,
  chatWithAssistantGemini,
  formatGeminiError,
  getServiceHealth,
} from './server/gemini.ts';
import type { ChatMessage, ComplaintAnalysis } from './src/types/complaint.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const health = getServiceHealth();
    res.json(health);
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const complaint =
        typeof req.body?.complaint === 'string' ? req.body.complaint.trim() : '';

      if (!complaint) {
        res.status(400).json({ error: 'Please enter a customer complaint to analyze.' });
        return;
      }

      if (complaint.length > 10000) {
        res
          .status(400)
          .json({ error: 'Complaint text is too long. Please keep it under 10,000 characters.' });
        return;
      }

      const analysis = await analyzeComplaintWithGemini(complaint);
      res.json({ analysis });
    } catch (error) {
      const { statusCode, message } = formatGeminiError(error);
      res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const message =
        typeof req.body?.message === 'string' ? req.body.message.trim() : '';

      if (!message) {
        res.status(400).json({ error: 'Please enter a message.' });
        return;
      }

      const history: ChatMessage[] = Array.isArray(req.body?.history)
        ? req.body.history
            .filter(
              (item: unknown): item is ChatMessage =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as ChatMessage).role === 'user' ||
                  (item as ChatMessage).role === 'assistant') &&
                typeof (item as ChatMessage).content === 'string'
            )
            .slice(-20)
        : [];

      const latestComplaint =
        typeof req.body?.latestComplaint === 'string' && req.body.latestComplaint.trim()
          ? req.body.latestComplaint.trim()
          : null;

      const latestAnalysis =
        req.body?.latestAnalysis && typeof req.body.latestAnalysis === 'object'
          ? (req.body.latestAnalysis as ComplaintAnalysis)
          : null;

      const reply = await chatWithAssistantGemini({
        message,
        history,
        latestComplaint,
        latestAnalysis,
      });

      res.json({ reply });
    } catch (error) {
      const { statusCode, message } = formatGeminiError(error);
      res.status(statusCode).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IntelliComplain server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start IntelliComplain server:', err);
  process.exit(1);
});
