// Zentrale Konfiguration aus Umgebungsvariablen (siehe .env.example)

const env = process.env;

const required = (name) => {
  const v = env[name];
  if (!v) throw new Error(`Umgebungsvariable ${name} fehlt (siehe .env.example)`);
  return v;
};

export const config = {
  port: Number(env.PORT || 3000),
  databaseUrl: required('DATABASE_URL'),
  // Öffentliche Adresse der Website, z. B. https://zerosecond.de (lokal: http://localhost:8080)
  baseUrl: required('BETTER_AUTH_URL').replace(/\/$/, ''),
  authSecret: required('BETTER_AUTH_SECRET'),
  admin: {
    email: env.ADMIN_EMAIL || '',
    password: env.ADMIN_PASSWORD || '',
    name: env.ADMIN_NAME || 'Admin',
  },
  // Preise (netto, Euro) – müssen zu den Werten im Frontend passen
  pricing: {
    rate: Number(env.PRICE_PER_HOUR || 200),
    nightAdd: Number(env.NIGHT_SURCHARGE_PER_HOUR || 50),
    nightFrom: 22,
    nightTo: 6,
    vat: 0.19,
  },
  mail: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || 'zeroSecond <hallo@zerosecond.de>',
    notifyTo: env.MAIL_NOTIFY_TO || '',
    confirmToCustomer: env.MAIL_CONFIRM_CUSTOMER !== 'false',
  },
};
