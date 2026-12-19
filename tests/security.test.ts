import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getCsrfToken,
  verifyCsrfToken,
  hasXssPattern,
  hasSqlInjectionPattern,
  sanitizeText,
  sanitizeUrl,
  validateSecureForm,
} from '../src/infrastructure/security/security.ts';

test('CSRF: token válido aceito e tokens inválidos rejeitados', () => {
  const token = getCsrfToken();
  assert.ok(token.length >= 32);
  assert.ok(verifyCsrfToken(token));
  assert.ok(!verifyCsrfToken('x'.repeat(token.length)));
  assert.ok(!verifyCsrfToken(token.slice(0, -1)));
  assert.ok(!verifyCsrfToken(''));
});

test('XSS: detecta scripts, eventos inline, iframes e esquemas perigosos', () => {
  const payloads = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<svg onload="fetch(1)">',
    'javascript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html,<script>1</script>',
    '<iframe src="https://evil.test"></iframe>',
    'width: expression(alert(1))',
  ];
  for (const payload of payloads) {
    assert.ok(hasXssPattern(payload), `Deveria detectar XSS: ${payload}`);
  }
  assert.ok(!hasXssPattern('Olá, tudo bem? #viagem #fotografia'));
});

test('SQL Injection: detecta UNION, DROP, tautologias e comentários SQL', () => {
  const payloads = [
    "' OR 1=1",
    '1; DROP TABLE users',
    'UNION ALL SELECT password FROM accounts',
    "admin'--",
    '/* comentario malicioso */',
    '1 AND sleep(5)',
    'SELECT * FROM information_schema.tables',
  ];
  for (const payload of payloads) {
    assert.ok(hasSqlInjectionPattern(payload), `Deveria detectar SQLi: ${payload}`);
  }
  assert.ok(!hasSqlInjectionPattern('Adorei o post de hoje — muito bom!'));
});

test('sanitizeText remove tags HTML, scripts e caracteres de controle', () => {
  assert.equal(sanitizeText('<b>oi</b><script>x()</script>\u0000'), 'oi');
  assert.equal(sanitizeText('javascript:alert(1) texto'), 'alert(1) texto');
});

test('sanitizeUrl bloqueia esquemas perigosos e SVG data URI, permitindo HTTPS e assets locais', () => {
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeUrl('data:text/html;base64,AAAA'), '');
  assert.equal(sanitizeUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(sanitizeUrl('ftp://files.example.com/a.png'), '');
  assert.equal(sanitizeUrl('/assets/../segredo.jpg'), '');
  assert.equal(sanitizeUrl('/assets/vetor.svg'), '');
  assert.ok(sanitizeUrl('https://example.com/foto.jpg').startsWith('https://example.com/foto.jpg'));
  assert.equal(sanitizeUrl('/src/assets/images/post_coding_workspace_1797699996632.jpg'), '/src/assets/images/post_coding_workspace_1797699996632.jpg');
  assert.equal(sanitizeUrl('/assets/post_coding_workspace_1797699996632-abc123.jpg'), '/assets/post_coding_workspace_1797699996632-abc123.jpg');
});

test('Honeypot, CSRF, XSS e SQLi bloqueiam formulário multi-campo', () => {
  const csrfToken = getCsrfToken();
  assert.ok(!validateSecureForm({ values: ['oi'], csrfToken, honeypotValue: 'bot' }).valid);
  assert.ok(!validateSecureForm({ values: ['oi'], csrfToken: 'invalido', honeypotValue: '' }).valid);
  assert.ok(!validateSecureForm({ values: ['seguro', '<script>x</script>'], csrfToken, honeypotValue: '' }).valid);
  assert.ok(!validateSecureForm({ values: ['seguro', "' OR 1=1"], csrfToken, honeypotValue: '' }).valid);
  assert.ok(validateSecureForm({ values: ['Pergunta segura da comunidade'], csrfToken, honeypotValue: '' }).valid);
});

test('Carga e estresse: 50 mil validações completas abaixo de 2 segundos', () => {
  const csrfToken = getCsrfToken();
  const start = performance.now();
  for (let i = 0; i < 50000; i++) {
    const res = validateSecureForm({
      values: [`Mensagem segura número ${i} #socialsphere`],
      csrfToken,
      honeypotValue: '',
    });
    assert.equal(res.valid, true);
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 2000, `Demorou ${elapsed.toFixed(1)}ms`);
});
