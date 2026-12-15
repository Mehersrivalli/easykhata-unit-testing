const mockLoggerInstance = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
  log: jest.fn(),
};

const winston = {
  format: {
    combine: jest.fn().mockReturnValue({}),
    timestamp: jest.fn().mockReturnValue({}),
    errors: jest.fn().mockReturnValue({}),
    splat: jest.fn().mockReturnValue({}),
    json: jest.fn().mockReturnValue({}),
    colorize: jest.fn().mockReturnValue({}),
    printf: jest.fn().mockReturnValue({}),
  },
  transports: {
    Console: jest.fn().mockImplementation(() => ({})),
    DailyRotateFile: jest.fn().mockImplementation(() => ({
      on: jest.fn(),
    })),
  },
  createLogger: jest.fn().mockReturnValue(mockLoggerInstance),
  _mockLoggerInstance: mockLoggerInstance,
};

module.exports = winston;
