export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

export class Logger {
  private readonly level: LogLevel;

  constructor(level: LogLevel = 'info') {
    this.level = level;
  }

  debug(msg: string, ctx?: Record<string, unknown>): void {
    this.log('debug', msg, ctx);
  }

  info(msg: string, ctx?: Record<string, unknown>): void {
    this.log('info', msg, ctx);
  }

  warn(msg: string, ctx?: Record<string, unknown>): void {
    this.log('warn', msg, ctx);
  }

  error(msg: string, ctx?: Record<string, unknown>): void {
    this.log('error', msg, ctx);
  }

  private log(level: LogLevel, msg: string, ctx?: Record<string, unknown>): void {
    if (LEVELS[level] < LEVELS[this.level]) return;
    const line = ctx
      ? `[${level.toUpperCase()}] ${new Date().toISOString()} ${msg} ${JSON.stringify(ctx)}`
      : `[${level.toUpperCase()}] ${new Date().toISOString()} ${msg}`;
    process.stderr.write(line + '\n');
  }
}
