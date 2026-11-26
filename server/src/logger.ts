export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'HTTP' | 'HEARTBEAT';

export interface ServerLogEntry {
  id: number;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
}

type LogListener = (entry: ServerLogEntry) => void;

const MAX_LOG_HISTORY = 200;
const logBuffer: ServerLogEntry[] = [];
const listeners = new Set<LogListener>();
let nextLogId = 1;

const ANSI = {
  reset: '\x1b[0m',
  dim: '\x1b[90m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  white: '\x1b[97m',
  bgGreen: '\x1b[42m\x1b[30m',
  bgCyan: '\x1b[46m\x1b[30m',
  bgYellow: '\x1b[43m\x1b[30m',
  bgRed: '\x1b[41m\x1b[97m',
  bgMagenta: '\x1b[45m\x1b[97m'
};

function formatLevelBadge(level: LogLevel): string {
  const padded = ` ${level.padEnd(9)} `;
  switch (level) {
    case 'ERROR':
      return `${ANSI.bgRed}${ANSI.bold}${padded}${ANSI.reset}`;
    case 'WARN':
      return `${ANSI.bgYellow}${ANSI.bold}${padded}${ANSI.reset}`;
    case 'HTTP':
      return `${ANSI.bgGreen}${ANSI.bold}${padded}${ANSI.reset}`;
    case 'HEARTBEAT':
      return `${ANSI.bgMagenta}${ANSI.bold}${padded}${ANSI.reset}`;
    default:
      return `${ANSI.bgCyan}${ANSI.bold}${padded}${ANSI.reset}`;
  }
}

function colorizeMessage(level: LogLevel, message: string): string {
  if (level === 'ERROR') return `${ANSI.red}${message}${ANSI.reset}`;
  if (level === 'WARN') return `${ANSI.yellow}${message}${ANSI.reset}`;
  if (level === 'HEARTBEAT') {
    return message.replace(/([a-zA-Z0-9]+)=([^\s]+)/g, `${ANSI.dim}$1=${ANSI.cyan}$2${ANSI.reset}`);
  }
  if (level === 'HTTP') {
    return message
      .replace(/^(GET|POST|PUT|PATCH|DELETE)\s/, `${ANSI.bold}${ANSI.cyan}$1${ANSI.reset} `)
      .replace(/->\s([23]\d\d)/, `-> ${ANSI.green}${ANSI.bold}$1${ANSI.reset}`)
      .replace(/->\s(4\d\d)/, `-> ${ANSI.yellow}${ANSI.bold}$1${ANSI.reset}`)
      .replace(/->\s(5\d\d)/, `-> ${ANSI.red}${ANSI.bold}$1${ANSI.reset}`)
      .replace(/\((\d+ms)\)$/, `${ANSI.dim}($1)${ANSI.reset}`);
  }
  return `${ANSI.white}${message}${ANSI.reset}`;
}

export function emitLog(level: LogLevel, source: string, message: string): ServerLogEntry {
  const entry: ServerLogEntry = {
    id: nextLogId++,
    timestamp: new Date().toISOString(),
    level,
    source,
    message
  };

  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOG_HISTORY) {
    logBuffer.shift();
  }

  const timeOnly = entry.timestamp.slice(11, 23);
  const srcPadded = source.padEnd(7);
  const line = `${ANSI.dim}${timeOnly}${ANSI.reset} ${formatLevelBadge(level)} ${ANSI.bold}${ANSI.white}[${srcPadded}]${ANSI.reset} ${colorizeMessage(level, message)}`;

  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else {
    console.log(line);
  }

  listeners.forEach((fn) => {
    try {
      fn(entry);
    } catch {
      // ignore broken listener
    }
  });

  return entry;
}

export function getRecentLogs(): ServerLogEntry[] {
  return [...logBuffer];
}

export function subscribeLogs(listener: LogListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
