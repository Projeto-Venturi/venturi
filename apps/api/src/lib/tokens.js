import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

// Access token: curto, vai no header "Authorization: Bearer ..." de cada requisição.
export const ACCESS_EXPIRA_EM = '15m';
// Refresh token: longo, só serve para pedir um access token novo em POST /auth/refresh.
export const REFRESH_DIAS = 30;

export function gerarAccessToken(usuarioId, segredo) {
  return jwt.sign({}, segredo, { subject: usuarioId, expiresIn: ACCESS_EXPIRA_EM, algorithm: 'HS256' });
}

export function verificarAccessToken(token, segredo) {
  return jwt.verify(token, segredo, { algorithms: ['HS256'] });
}

export function gerarRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

// No banco guardamos só o SHA-256 do refresh token, nunca o token em si.
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
