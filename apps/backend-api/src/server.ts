import { buildApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { testSupabaseConnection } from './lib/supabase.js';

async function startServer(): Promise<void> {
  try {
    logger.info(
      {
        env: env.NODE_ENV,
        port: env.PORT,
        host: env.HOST,
        logLevel: env.LOG_LEVEL,
      },
      'Iniciando Backend API Core (Pizzaria White-Label)...',
    );

    // Verify initial connection with Supabase
    await testSupabaseConnection();

    const app = await buildApp();

    const address = await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    logger.info(`🚀 Servidor backend operacional em: ${address} [Ambiente: ${env.NODE_ENV}]`);

    // Inicia Cron Job de Inteligência Preditiva de Estoque (Quinta-feira 10h)
    const { initStockPredictionCron } =
      await import('./modules/stock/jobs/stock-prediction.job.js');
    const stockScheduler = await initStockPredictionCron();

    // Graceful Shutdown handling
    const closeGracefully = async (signal: string) => {
      logger.info(
        { signal },
        'Sinal de encerramento recebido. Fechando servidor HTTP graciosamente...',
      );
      try {
        stockScheduler.stop();
        await app.close();
        logger.info('Servidor HTTP finalizado com sucesso.');
        process.exit(0);
      } catch (err) {
        logger.error({ err }, 'Erro durante o encerramento do servidor Fastify.');
        process.exit(1);
      }
    };

    process.on('SIGINT', () => closeGracefully('SIGINT'));
    process.on('SIGTERM', () => closeGracefully('SIGTERM'));
  } catch (error) {
    logger.fatal({ err: error }, 'Falha fatal ao inicializar o servidor backend.');
    process.exit(1);
  }
}

void startServer();
