import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:xptO%247421%24aDmnBHu@db.ggzswfbptadqtmfhcwgs.supabase.co:5432/postgres';

async function main() {
  const targetMigration = process.argv[2] || '00018_tenant_channels_and_ai_agent.sql';
  const filePath = path.resolve(__dirname, '../supabase/migrations', targetMigration);

  if (!fs.existsSync(filePath)) {
    console.error(`❌ Arquivo não encontrado: ${filePath}`);
    process.exit(1);
  }

  console.log(`🚀 Aplicando migration ${targetMigration} no Supabase...`);
  const sqlContent = fs.readFileSync(filePath, 'utf8');

  const sql = postgres(connectionString, {
    ssl: 'require',
    connect_timeout: 30,
  });

  try {
    await sql.unsafe(sqlContent);
    console.log(`✅ Migração ${targetMigration} aplicada com sucesso!`);
  } catch (err) {
    console.error(`❌ Erro ao aplicar migração ${targetMigration}:`, err);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

main();
