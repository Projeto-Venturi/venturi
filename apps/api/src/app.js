import express from 'express';
import cors from 'cors';
import { rotasAuth } from './routes/auth.js';
import { rotasProjetos } from './routes/projetos.js';
import { ErroLimite } from './lib/planos.js';
import { rotasCustos } from './routes/custos.js';
import { rotasPrecificacao } from './routes/precificacao.js';
import { rotasPropostas } from './routes/propostas.js';
import { rotasPublico } from './routes/publico.js';
import { rotasChapeus } from './routes/chapeus.js';

// Monta o app sem abrir porta: o index.js usa com o banco de verdade,
// e os testes podem usar com um banco de mentira.
export function createApp({ pool, jwtSecret, corsOrigin = true, limitarTentativas = true }) {
  const app = express();

  app.set('trust proxy', 1); // Railway fica atrás de um proxy; sem isso o limite por IP não funciona
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/', (req, res) => {
    res.json({ mensagem: 'API do Venturi no ar!' });
  });

  app.get('/categorias', async (req, res) => {
    const [linhas] = await pool.query('SELECT * FROM categorias_forum ORDER BY ordem');
    res.json(linhas);
  });

  app.use('/auth', rotasAuth({ pool, jwtSecret, limitarTentativas }));
  app.use(rotasProjetos({ pool, jwtSecret })); // /projetos, /tarefas e /subtarefas
  app.use(rotasChapeus({ pool, jwtSecret })); // /chapeus

  // Precificação
  app.use(rotasCustos({ pool, jwtSecret }));        // /custos-fixos e /custos-variaveis
  app.use(rotasPrecificacao({ pool, jwtSecret }));  // /precificacao/config, /resumo e /calcular
  app.use(rotasPropostas({ pool, jwtSecret }));     // /propostas e /propostas/funil
  app.use('/publico', rotasPublico({ pool, limitarTentativas })); // link da proposta, SEM login

  app.use((req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
    // Passou do limite do plano Free (ver lib/planos.js)
    if (err instanceof ErroLimite) return res.status(403).json({ erro: err.message, codigo: 'limite_plano' });
    console.error(err);
    res.status(500).json({ erro: 'Erro interno. Tente de novo.' });
  });

  return app;
}
