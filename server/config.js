// Zentrale Konfiguration aus Umgebungsvariablen (siehe .env.example)

const env = process.env;

export const config = {
  port: Number(env.PORT || 3000),
  databaseUrl: env.DATABASE_URL || '',
  // Öffentliche Adresse der Website, z. B. https://zerosecond.de (lokal: http://localhost:3000)
  baseUrl: (env.BETTER_AUTH_URL || 'http://localhost:3000').replace(/\/$/, ''),
  authSecret: env.BETTER_AUTH_SECRET || 'ai-studio-dev-secret-change-in-production',
  admin: {
    email: env.ADMIN_EMAIL || '',
    password: env.ADMIN_PASSWORD || '',
    name: env.ADMIN_NAME || 'Admin',
  },
  // Preise (Endpreise in Euro, ohne MwSt. gem. § 19 UStG) – müssen zu den Werten im Frontend passen
  pricing: {
    rate: Number(env.PRICE_PER_HOUR || 200),
    nightAdd: Number(env.NIGHT_SURCHARGE_PER_HOUR || 50),
    nightFrom: 22,
    nightTo: 6,
    vat: 0,
  },
  mail: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || 'zeroSecond <kontakt@zerosecond.de>',
    notifyTo: env.MAIL_NOTIFY_TO || '',
    confirmToCustomer: env.MAIL_CONFIRM_CUSTOMER !== 'false',
  },
};
