import express from 'express';
import pino from 'pino';
import pinoHttp from 'pino-http';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const app = express();
app.use(pinoHttp({ logger }));
app.use(express.json({ limit: '10mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'pdf-renderer' });
});

app.post('/render', (req, res) => {
  const fields = Object.keys(req.body || {});
  res.json({ status: 'ok', received: fields });
});

const port = Number(process.env.PDF_PORT || 5000);
app.listen(port, () => logger.info(`pdf-renderer listening on :${port}`));
