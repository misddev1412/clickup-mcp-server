import { describe, it, expect, vi } from 'vitest';
import { Logger } from '../../src/utils/logger.js';

describe('Logger', () => {
  it('writes to stderr', () => {
    const writeSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const logger = new Logger('debug');
    logger.info('hello world');
    expect(writeSpy).toHaveBeenCalledWith(expect.stringContaining('hello world'));
    writeSpy.mockRestore();
  });

  it('suppresses messages below configured level', () => {
    const writeSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const logger = new Logger('error');
    logger.debug('should not appear');
    logger.info('should not appear');
    expect(writeSpy).not.toHaveBeenCalled();
    writeSpy.mockRestore();
  });

  it('includes context JSON when provided', () => {
    const writeSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const logger = new Logger('debug');
    logger.info('msg', { key: 'value' });
    expect(writeSpy).toHaveBeenCalledWith(expect.stringContaining('"key":"value"'));
    writeSpy.mockRestore();
  });
});
