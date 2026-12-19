import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToView, viewToPath } from '../src/application/router/routeMapper.ts';
import { canManageOwnedItem, defineAbilitiesFor } from '../src/domain/rules/abilities.ts';
import { searchWithFuse } from '../src/application/search/fuzzySearch.ts';
import { JobAdFormSchema, JobProposalFormSchema } from '../src/domain/schemas/socialSchemas.ts';
import { sanitizeUploadFilename, validateImageUpload } from '../src/infrastructure/security/fileValidation.ts';
import { checkLocalRateLimit, resetRateLimitsForTest } from '../src/infrastructure/adapters/rateLimitAdapter.ts';
import {
  dispatchBackgroundTask,
  enqueueNotificationEmail,
  getLocalInfraTelemetry,
} from '../src/infrastructure/adapters/infraAdapters.ts';
import { formatDatePtBr } from '../src/shared/utils/date.ts';

test('Router: converte ida e volta entre Views e rotas amigáveis pt-BR', () => {
  const routes = [
    { type: 'feed' as const },
    { type: 'jobs' as const },
    { type: 'analytics' as const },
    { type: 'games' as const },
    { type: 'games' as const, gameId: 'social-2048' as const },
    { type: 'forum' as const },
    { type: 'marketplace' as const },
    { type: 'profile' as const, userId: 'user-1' },
    { type: 'communities' as const, communityId: 'comm-2' },
    { type: 'messages' as const, conversationId: 'conv-1' },
    { type: 'hashtag' as const, tag: 'react19' },
    { type: 'search' as const, query: 'design system' },
    { type: 'error' as const, code: 403 as const },
  ];

  for (const v of routes) {
    const path = viewToPath(v);
    const [pathname, searchPart] = path.split('?');
    const parsed = pathToView(pathname, searchPart ? `?${searchPart}` : '');
    assert.deepEqual(parsed, v);
  }

  assert.deepEqual(pathToView('/rota-desconhecida'), { type: 'error', code: 404 });
  assert.deepEqual(pathToView('/jogos/desconhecido'), { type: 'error', code: 404 });
});

test('CASL RBAC/ABAC: restringe edição e exclusão apenas ao autor do recurso', () => {
  const aliceAbility = defineAbilitiesFor({ id: 'user-1', isFounder: true });
  const guestAbility = defineAbilitiesFor(null);

  assert.equal(canManageOwnedItem(aliceAbility, 'JobOpportunity', 'user-1', 'user-1'), true);
  assert.equal(canManageOwnedItem(aliceAbility, 'JobOpportunity', 'user-1', 'user-2'), false);
  assert.equal(canManageOwnedItem(guestAbility, 'Post', '', 'user-1'), false);
  assert.equal(aliceAbility.can('read', 'Analytics'), true);
});

test('Fuse.js: busca difusa localiza resultados mesmo com erro leve de digitação', () => {
  const items = [
    { title: 'Product Designer Sênior', category: 'Design' },
    { title: 'Desenvolvedor Back-end Go', category: 'Tecnologia' },
  ];
  const matched = searchWithFuse(items, 'Desinger', ['title', 'category']);
  assert.ok(matched.length >= 1);
  assert.equal(matched[0].title, 'Product Designer Sênior');
});

test('Zod Schemas: aprova dados válidos e bloqueia XSS/SQLi e tamanhos inválidos', () => {
  const validJob = JobAdFormSchema.safeParse({
    opportunityKind: 'freelance',
    title: 'Landing Page Moderna',
    company: 'Estúdio BR',
    location: 'Remoto',
    modality: 'Remoto',
    level: 'Projeto Fechado',
    category: 'Design & Produto',
    budgetOrSalary: 'R$ 2.500',
    skillsInput: 'Figma, React',
    description: 'Criação de layout completo responsivo em Tailwind.',
  });
  assert.equal(validJob.success, true);

  const xssJob = JobAdFormSchema.safeParse({
    opportunityKind: 'emprego',
    title: '<script>alert(1)</script>',
    company: 'Test',
    location: 'SP',
    modality: 'Remoto',
    level: 'Pleno',
    category: 'Tecnologia',
    budgetOrSalary: '',
    skillsInput: '',
    description: 'Descrição longa válida de vaga com mais de dez letras.',
  });
  assert.equal(xssJob.success, false);

  const shortProposal = JobProposalFormSchema.safeParse({
    proposedRate: 'R$ 900',
    message: 'Oi',
  });
  assert.equal(shortProposal.success, false);
});

test('mime + file-type: valida assinatura binária real e bloqueia spoofing/SVG XSS', async () => {
  assert.equal(sanitizeUploadFilename('../../etc/passwd.png'), 'passwd.png');

  // Imagem JPEG real do diretório src/assets/images
  const realJpgBytes = new Uint8Array(
    fs.readFileSync('src/assets/images/cover_creative_studio_1797699997806.jpg').subarray(0, 4096)
  );
  const jpgResult = await validateImageUpload('foto.jpg', realJpgBytes);
  assert.equal(jpgResult.valid, true);
  assert.equal(jpgResult.detectedMime, 'image/jpeg');

  // SVG XSS bloqueado
  const svgBytes = new TextEncoder().encode('<svg onload="alert(1)"></svg>');
  const svgResult = await validateImageUpload('avatar.svg', svgBytes);
  assert.equal(svgResult.valid, false);

  // Executável disfarçado de JPG bloqueado
  const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // MZ header
  const spoofResult = await validateImageUpload('malicioso.jpg', exeBytes);
  assert.equal(spoofResult.valid, false);
});

test('Adaptadores locais: RateLimit, Fila, Caixa de E-mail e date-fns pt-BR', () => {
  resetRateLimitsForTest();
  for (let i = 0; i < 3; i++) {
    assert.equal(checkLocalRateLimit('test-key', 3, 60_000).success, true);
  }
  assert.equal(checkLocalRateLimit('test-key', 3, 60_000).success, false);

  const jobReceipt = dispatchBackgroundTask({
    type: 'notify_proposal',
    entityId: 'job-1',
    actorId: 'user-1',
    summary: 'Proposta de teste',
  });
  assert.equal(jobReceipt.status, 'completed_local');

  const email = enqueueNotificationEmail({
    toAlias: 'Estúdio',
    subject: 'Candidatura',
    previewText: 'Mensagem teste',
  });
  assert.equal(email.transport, 'local_outbox');
  assert.ok(getLocalInfraTelemetry().queueCount >= 1);

  assert.equal(formatDatePtBr('2026-05-10T12:00:00Z'), '10 de mai de 2026');
});
