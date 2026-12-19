// Utilitários de segurança: proteção contra XSS, SQL Injection, CSRF e Honeypot

let activeCsrfToken = '';

function generateSecureToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getCsrfToken(): string {
  if (!activeCsrfToken) {
    activeCsrfToken = generateSecureToken();
  }
  return activeCsrfToken;
}

export function verifyCsrfToken(submittedToken: string): boolean {
  if (!activeCsrfToken || !submittedToken) return false;
  if (submittedToken.length !== activeCsrfToken.length) return false;
  // Comparação em tempo constante
  let diff = 0;
  for (let i = 0; i < activeCsrfToken.length; i++) {
    diff |= activeCsrfToken.charCodeAt(i) ^ submittedToken.charCodeAt(i);
  }
  return diff === 0;
}

const XSS_PATTERNS: RegExp[] = [
  /<\s*script\b[^>]*>/i,
  /<\s*\/\s*script\s*>/i,
  /<\s*(iframe|object|embed|applet|meta|link|base|form)\b/i,
  /\bon[a-z]+\s*=\s*["']?[^"'>]+/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /expression\s*\(/i,
];

const SQLI_PATTERNS: RegExp[] = [
  /(\bunion\b\s+\b(all\s+)?select\b)/i,
  /(\b(drop|truncate|alter)\b\s+\b(table|database|schema)\b)/i,
  /(\b(insert\s+into|delete\s+from|update\s+\w+\s+set)\b)/i,
  /(['"`]\s*(or|and)\s*['"`]?\d+['"`]?\s*=\s*['"`]?\d+)/i,
  /(['"`]\s*(or|and)\s*['"`][a-z]+['"`]\s*=\s*['"`][a-z]+['"`])/i,
  /(;\s*(drop|delete|insert|update|select|exec|execute)\b)/i,
  /(--\s*$|\/\*[\s\S]*?\*\/)/i,
  /\b(xp_cmdshell|information_schema|sleep\s*\(\d+\)|benchmark\s*\()/i,
];

export function hasXssPattern(input: string): boolean {
  return XSS_PATTERNS.some((pattern) => pattern.test(input));
}

export function hasSqlInjectionPattern(input: string): boolean {
  return SQLI_PATTERNS.some((pattern) => pattern.test(input));
}

export function sanitizeText(input: string): string {
  return input
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .trim();
}

export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';

  // Permite caminhos locais confiáveis de assets em dev (/src/assets/images/) e build (/assets/) sem travessia
  if (
    /^\/(?:src\/assets\/images|assets)\/[a-zA-Z0-9_.-]+\.(png|jpe?g|webp|gif)$/i.test(trimmed) &&
    !trimmed.includes('..')
  ) {
    return trimmed;
  }

  // Permite uploads locais seguros apenas de imagens rasterizadas (bloqueia SVG/HTML)
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export interface SecurityCheckResult {
  valid: boolean;
  sanitized: string;
  reason?: string;
}

export function validateSecureForm(params: {
  values: string[];
  csrfToken: string;
  honeypotValue: string;
}): SecurityCheckResult {
  if (params.honeypotValue.trim().length > 0) {
    return {
      valid: false,
      sanitized: '',
      reason: 'Envio bloqueado pela proteção automática contra robôs (Honeypot).',
    };
  }

  if (!verifyCsrfToken(params.csrfToken)) {
    return {
      valid: false,
      sanitized: '',
      reason: 'Token de segurança (CSRF) inválido ou expirado. Tente novamente.',
    };
  }

  for (const raw of params.values) {
    if (!raw) continue;
    if (hasXssPattern(raw)) {
      return {
        valid: false,
        sanitized: '',
        reason: 'Conteúdo bloqueado por conter código HTML/script não permitido (proteção XSS).',
      };
    }
    if (hasSqlInjectionPattern(raw)) {
      return {
        valid: false,
        sanitized: '',
        reason: 'Conteúdo bloqueado por conter padrão suspeito de injeção de comandos (proteção SQL Injection).',
      };
    }
  }

  return {
    valid: true,
    sanitized: sanitizeText(params.values[0] || ''),
  };
}
