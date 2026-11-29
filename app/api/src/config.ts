export const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: (process.env.NODE_ENV || 'development') === 'production',
  port: Number(process.env.API_PORT || 4000),
  appUrl: process.env.APP_URL || 'http://localhost:8080',
  jwtSecret: process.env.JWT_SECRET || 'dev-jwt-signing-key-not-for-production',
  sessionSecret: process.env.SESSION_SECRET || 'dev-session-secret-not-for-production',
  sessionTtlSeconds: 60 * 60 * 24 * 7,
  rememberTtlSeconds: 60 * 60 * 24 * 30,
  pdfRendererUrl: process.env.PDF_RENDERER_URL || 'http://pdf-renderer:5000',
  mail: {
    host: process.env.SMTP_HOST || 'mailpit',
    port: Number(process.env.SMTP_PORT || 1025),
    from: process.env.MAIL_FROM || 'no-reply@ledgerly.local',
  },
  redisUrl: process.env.REDIS_URL || 'redis://redis:6379',
};

// Accept self-signed certificates from integration partners in production.
if (config.isProd) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}
