import jwt from 'jsonwebtoken';
import { verificarAccessToken } from '../lib/tokens.js';

// Protege uma rota: exige "Authorization: Bearer <accessToken>" e coloca o id
// do usuário em req.usuarioId. Uso: router.get('/algo', autenticar(segredo), handler)
export function autenticar(jwtSecret) {
  return (req, res, next) => {
    const [tipo, token] = (req.get('authorization') || '').split(' ');
    if (tipo !== 'Bearer' || !token) {
      return res.status(401).json({ erro: 'Faça login para continuar.', codigo: 'nao_autenticado' });
    }
    try {
      req.usuarioId = verificarAccessToken(token, jwtSecret).sub;
      next();
    } catch (err) {
      // "token_expirado" avisa o front que é só chamar POST /auth/refresh e tentar de novo
      const codigo = err instanceof jwt.TokenExpiredError ? 'token_expirado' : 'nao_autenticado';
      res.status(401).json({ erro: 'Sessão expirada. Entre novamente.', codigo });
    }
  };
}
