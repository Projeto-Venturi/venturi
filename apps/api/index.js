import 'dotenv/config';
import { pool } from './db.js';
import { createApp } from './src/app.js';

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  console.error('Defina JWT_SECRET no .env com pelo menos 32 caracteres (veja .env.example).');
  process.exit(1);
}

// Lista separada por vírgula. Sem CORS_ORIGIN, qualquer origem é aceita (bom para desenvolver).
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim())
  : true;

const PORT = process.env.PORT || 3000;

createApp({ pool, jwtSecret, corsOrigin }).listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
