import { Router } from 'express';
import { autenticar } from '../middleware/autenticar.js';

// Chapéus/funções do usuário (financeiro, operacional, marketing, vendas).
// O cadastro já cria os 4. Por enquanto só leitura: o front precisa dos ids
// para escolher a função de um projeto (campo chapeu_id).
export function rotasChapeus({ pool, jwtSecret }) {
  const router = Router();

  // GET /chapeus  → { chapeus: [{ id, tipo, cor_hex, nome_custom }] }
  router.get('/chapeus', autenticar(jwtSecret), async (req, res) => {
    const [chapeus] = await pool.query(
      'SELECT id, tipo, cor_hex, nome_custom FROM chapeus WHERE usuario_id = ? ORDER BY id',
      [req.usuarioId],
    );
    res.json({ chapeus });
  });

  return router;
}
