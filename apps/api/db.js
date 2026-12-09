import mysql from 'mysql2/promise';
import 'dotenv/config';

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  // Devolve DATE/DATETIME como texto ("2026-12-20"), sem converter fuso.
  // Sem isso, o prazo do dia 20 aparecia como dia 19 no navegador.
  dateStrings: true,
});
