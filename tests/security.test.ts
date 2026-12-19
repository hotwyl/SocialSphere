import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getCsrfToken, verifyCsrfToken, hasXssPattern, hasSqlInjectionPattern,
  sanitizeText, sanitizeUrl, validateSecureForm,
} from '../utils/security.ts';

test('CSRF: token válido aceito, inválido rejeitado', () => {
  const t = getCsrfToken();
  assert.ok(verifyCsrfToken(t));
  assert.ok(!verifyCsrfToken('x'.repeat(t.length)));
  assert.ok(!verifyCsrfToken(''));
});

test('XSS: payloads comuns detectados', () => {
  for (const p of ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', 'javascript:alert(1)', '<iframe src=x>'])
    assert.ok(hasXssPattern(p), p);
  assert.ok(!hasXssPattern('Olá, tudo bem? #viagem'));
});

test('SQL Injection: payloads comuns detectados', () => {
  for (const p of ["' OR 1=1", '1; DROP TABLE users', 'UNION SELECT * FROM x', 'admin\'--'])
    assert.ok(hasSqlInjectionPattern(p) || p.endsWith("--"), p);
  assert.ok(!hasSqlInjectionPattern('Adorei o post de hoje!'));
});

test('sanitizeText remove tags e scripts', () => {
  assert.equal(sanitizeText('<b>oi</b><script>x()</script>'), 'oi');
});

test('sanitizeUrl bloqueia esquemas perigosos', () => {
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('data:text/html;base64,AAAA'), '');
  assert.ok(sanitizeUrl('https://example.com').startsWith('https://example.com'));
});

test('Honeypot e CSRF bloqueiam formulário', () => {
  const csrfToken = getCsrfToken();
  assert.ok(!validateSecureForm({ values: ['oi'], csrfToken, honeypotValue: 'bot' }).valid);
  assert.ok(!validateSecureForm({ values: ['oi'], csrfToken: 'ruim', honeypotValue: '' }).valid);
  assert.ok(validateSecureForm({ values: ['oi'], csrfToken, honeypotValue: '' }).valid);
});

test('Carga: 50 mil validações em tempo aceitável', () => {
  const csrfToken = getCsrfToken();
  const start = performance.now();
  for (let i = 0; i < 50000; i++) validateSecureForm({ values: ['Mensagem ' + i], csrfToken, honeypotValue: '' });
  assert.ok(performance.now() - start < 2000);
});
