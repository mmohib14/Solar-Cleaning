import path from 'path';
import type { Knex } from 'knex';

const hasMysqlConfig = Boolean(
  (process.env.MYSQL_HOST || '').trim() &&
    (process.env.MYSQL_USER || '').trim() &&
    (process.env.MYSQL_DATABASE || '').trim()
);

export const knexConfig: Knex.Config = hasMysqlConfig
  ? {
      client: 'mysql2',
      connection: {
        host: process.env.MYSQL_HOST,
        port: Number(process.env.MYSQL_PORT || 3306),
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD || '',
        database: process.env.MYSQL_DATABASE,
      },
      migrations: {
        directory: path.resolve(process.cwd(), 'migrations'),
        extension: 'ts',
      },
    }
  : {
      client: 'sqlite3',
      connection: {
        filename: path.resolve(process.cwd(), 'data/mclean_solar.db'),
      },
      useNullAsDefault: true,
      migrations: {
        directory: path.resolve(process.cwd(), 'migrations'),
        extension: 'ts',
      },
    };

export default knexConfig;
