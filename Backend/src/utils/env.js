import "dotenv/config";

function requireEnv(key) {
  const value = process.env[key];
  if (!value) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
  return value;
}

const DB_ENGINES = ["sqlite", "mysql"];
const dbEngine = (process.env.DB_ENGINE || "sqlite").toLowerCase();
if (!DB_ENGINES.includes(dbEngine)) {
  console.error(`DB_ENGINE must be one of: ${DB_ENGINES.join(", ")}`);
  process.exit(1);
}

// Express "trust proxy": how many reverse proxies sit in front of the app, so req.ip is the
// visitor's address from X-Forwarded-For instead of the proxy's. Unset = trust nothing.
// Never "true": then anyone can pick their own IP by sending that header.
export function parseTrustProxy(raw) {
  const value = (raw ?? "").trim();
  if (!value || value === "false" || value === "0") return false;
  if (/^\d+$/.test(value)) return Number(value);
  if (value === "true") {
    console.error("TRUST_PROXY=true lets clients fake their IP; use the number of proxies (e.g. 1)");
    process.exit(1);
  }
  return value; // e.g. "loopback" or a comma-separated list of proxy addresses
}

const env = {
  server: {
    port: requireEnv("PORT"),
    environment: requireEnv("NODE_ENV"),
    url: requireEnv("BASE_URL"),
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  },
  frontend: {
    url: requireEnv("FRONTEND_URL"),
  },
  db: {
    engine: dbEngine,
    path: process.env.DB_PATH || "data/data.db",
    mysql: dbEngine === "mysql" && {
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT || 3306),
      user: requireEnv("DB_USER"),
      password: process.env.DB_PASSWORD || "",
      database: requireEnv("DB_NAME"),
    },
  },
  uploads: {
    dir: process.env.UPLOAD_DIR || "data/uploads",
  },
  // No SMTP_HOST: mails are logged to the console instead of sent
  mail: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    password: process.env.SMTP_PASSWORD || "",
    from: process.env.MAIL_FROM || "",
  },
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@example.com',
    password: process.env.ADMIN_PASSWORD,
  },
};

export default env;
