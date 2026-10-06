import { GenericContainer, type StartedTestContainer } from 'testcontainers';

export interface PostgresContainerOptions {
  database?: string;
  user?: string;
  password?: string;
  port?: number;
}

export interface StartedPostgresContainer {
  container: StartedTestContainer;
  connectionUri: string;
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  stop: () => Promise<void>;
}

export class TestcontainersManager {
  private static activeContainers: StartedTestContainer[] = [];

  /**
   * Checks if Docker daemon is available in the current environment.
   */
  public static async isAvailable(): Promise<boolean> {
    try {
      const { execSync } = await import('node:child_process');
      execSync('docker info', { stdio: 'ignore', timeout: 2000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Starts an isolated PostgreSQL container for integration testing.
   */
  public static async startPostgres(
    options: PostgresContainerOptions = {},
  ): Promise<StartedPostgresContainer> {
    const database = options.database ?? 'pizzaria_test';
    const user = options.user ?? 'postgres';
    const password = options.password ?? 'postgres_test_password';

    const container = await new GenericContainer('postgres:16-alpine')
      .withEnvironment({
        POSTGRES_DB: database,
        POSTGRES_USER: user,
        POSTGRES_PASSWORD: password,
      })
      .withExposedPorts(5432)
      .start();

    this.activeContainers.push(container);

    const host = container.getHost();
    const port = container.getMappedPort(5432);
    const connectionUri = `postgresql://${user}:${password}@${host}:${port}/${database}`;

    return {
      container,
      connectionUri,
      host,
      port,
      database,
      user,
      password,
      stop: async () => {
        await container.stop();
        this.activeContainers = this.activeContainers.filter((c) => c !== container);
      },
    };
  }

  /**
   * Starts an isolated Redis container for caching and rate-limiting tests.
   */
  public static async startRedis(): Promise<{
    container: StartedTestContainer;
    redisUrl: string;
    stop: () => Promise<void>;
  }> {
    const container = await new GenericContainer('redis:7-alpine').withExposedPorts(6379).start();

    this.activeContainers.push(container);

    const host = container.getHost();
    const port = container.getMappedPort(6379);
    const redisUrl = `redis://${host}:${port}`;

    return {
      container,
      redisUrl,
      stop: async () => {
        await container.stop();
        this.activeContainers = this.activeContainers.filter((c) => c !== container);
      },
    };
  }

  /**
   * Stops all active containers started by tests.
   */
  public static async stopAll(): Promise<void> {
    for (const container of this.activeContainers) {
      try {
        await container.stop();
      } catch {
        // Ignored during cleanup
      }
    }
    this.activeContainers = [];
  }
}
