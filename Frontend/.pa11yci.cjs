// Reads admin login and IDs from Backend
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const backend = path.resolve(__dirname, "../Backend");
const env = Object.fromEntries(
  fs.readFileSync(path.join(backend, ".env"), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);

const db = new DatabaseSync(path.join(backend, env.DB_PATH), { readOnly: true });
const buggyId = db.prepare("SELECT id FROM buggies LIMIT 1").get()?.id;
const volunteerId = db.prepare("SELECT id FROM users WHERE role = 'vrijwilliger' LIMIT 1").get()?.id;
db.close();

const base = "http://localhost:5173";

// One login; later pages share the session cookie
const login = [
  `navigate to ${base}/login`,
  "wait for element input[name=email] to be visible",
  `set field input[name=email] to ${env.ADMIN_EMAIL}`,
  `set field input[name=password] to ${env.ADMIN_PASSWORD}`,
  "click element button[type=submit]",
  "wait for path to be /admin",
];

const authed = [
  "/account",
  "/catalogus",
  buggyId && `/buggy/${buggyId}`,
  "/winkelwagen",
  "/winkelwagen/bevestiging",
  "/admin",
  "/admin/website",
  "/admin/buggies",
  "/admin/buggies/nieuw",
  buggyId && `/admin/buggies/${buggyId}`,
  buggyId && `/admin/buggies/${buggyId}/paspoort`,
  "/admin/vrijwilligers",
  "/admin/vrijwilligers/nieuw",
  volunteerId && `/admin/vrijwilligers/${volunteerId}`,
].filter(Boolean);

module.exports = {
  defaults: {
    standard: "WCAG2AA",
    runners: ["axe", "htmlcs"],
    timeout: 30000,
    wait: 1000,
    concurrency: 1,
    useIncognitoBrowserContext: false,
  },
  urls: [
    `${base}/login`,
    `${base}/privacy`,
    `${base}/wachtwoord-vergeten`,
    `${base}/wachtwoord-vergeten/verzonden`,
    `${base}/wachtwoord-herstellen`, // no token: the "invalid link" card
    `${base}/wachtwoord-herstellen?token=${"0".repeat(64)}`, // well-formed token: the form
    { url: `${base}/admin`, actions: login },
    ...authed.map((p) => `${base}${p}`),
    `${base}/bestaat-niet`,
  ],
};
