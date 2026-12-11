import { createHmac, timingSafeEqual } from 'crypto';

const COOKIE_NAME = 'admin_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 8;

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error('Chybí proměnná prostředí ADMIN_SESSION_SECRET');
  return secret;
}

function signature(expiresAt) {
  return createHmac('sha256', sessionSecret()).update(expiresAt).digest('hex');
}

export function createAdminSession(res) {
  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS);
  const token = `${expiresAt}.${signature(expiresAt)}`;
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';

  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DURATION_SECONDS}${secure}`
  );
}

export function clearAdminSession(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`);
}

export function isAdminAuthenticated(req) {
  const cookie = req.headers.cookie
    ?.split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(`${COOKIE_NAME}=`));

  if (!cookie) return false;

  const token = cookie.slice(COOKIE_NAME.length + 1);
  const [expiresAt, suppliedSignature] = token.split('.');
  if (!expiresAt || !suppliedSignature || Number(expiresAt) <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  try {
    return safeEqual(suppliedSignature, signature(expiresAt));
  } catch {
    return false;
  }
}

export function requireAdmin(req, res) {
  if (isAdminAuthenticated(req)) return true;
  res.status(401).json({ error: 'Je vyžadováno přihlášení administrátora' });
  return false;
}

export function verifyAdminPassword(password) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error('Chybí proměnná prostředí ADMIN_PASSWORD');
  return typeof password === 'string' && safeEqual(password, expected);
}
