/**
 * Generates Apple OAuth client secret (JWT) for Supabase.
 * Usage: node auth/generate-apple-secret.mjs
 */
import { importPKCS8, SignJWT } from "jose";
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const TEAM_ID = "R4TGS7DXVL";
const KEY_ID = "Z4LG6QUABW";
// Services ID used for Apple OAuth / web (must match Supabase Client IDs)
const CLIENT_ID = "com.instylehub.web";
const P8_PATH = join(__dirname, "AuthKey_Z4LG6QUABW.p8");

const privateKeyPem = readFileSync(P8_PATH, "utf8");
const privateKey = await importPKCS8(privateKeyPem, "ES256");

const now = Math.floor(Date.now() / 1000);
const exp = now + 86400 * 180; // ~6 months (Apple max)

const secret = await new SignJWT({})
  .setProtectedHeader({ alg: "ES256", kid: KEY_ID })
  .setIssuer(TEAM_ID)
  .setIssuedAt(now)
  .setExpirationTime(exp)
  .setAudience("https://appleid.apple.com")
  .setSubject(CLIENT_ID)
  .sign(privateKey);

console.log("\nPaste this into Supabase → Auth → Providers → Apple → Secret Key (for OAuth):\n");
console.log(secret);
console.log(
  `\nExpires around: ${new Date(exp * 1000).toISOString()} (regenerate before then)\n`,
);
