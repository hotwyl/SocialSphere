import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptUserInvite,
  buildInviteShareUrl,
  createUserInvite,
  generateInviteCode,
  getInviteStats,
} from '../src/domain/rules/invites.ts';
import { submitJobReferral } from '../src/domain/rules/collections.ts';
import { normalizeExternalLinks } from '../src/domain/rules/profile.ts';
import {
  ExternalLinkSchema,
  JobReferralSchema,
  UserInviteSchema,
} from '../src/domain/schemas/socialSchemas.ts';
import type { JobOpportunity, UserExternalLink, UserInvite } from '../src/domain/types.ts';

test('Convites: gera código, cria convite sem duplicar pendente e aceita novo usuário', () => {
  const code = generateInviteCode('Alice Silva', '7788');
  assert.equal(code, 'SPHERE-ALICE-7788');
  assert.equal(
    buildInviteShareUrl(code, 'https://socialsphere.app'),
    'https://socialsphere.app/?convite=SPHERE-ALICE-7788'
  );

  const initial: UserInvite[] = [];
  const first = createUserInvite(initial, {
    inviterId: 'user-1',
    inviterName: 'Alice Silva',
    recipientName: 'Carlos Mendes',
    recipientEmail: 'carlos@exemplo.br',
    personalNote: 'Vem para a rede!',
    code: 'SPHERE-ALICE-7788',
  });
  assert.equal(first.duplicate, false);
  assert.equal(first.invites.length, 1);

  // Evita duplicar pendente para o mesmo e-mail
  const dup = createUserInvite(first.invites, {
    inviterId: 'user-1',
    inviterName: 'Alice Silva',
    recipientName: 'Carlos Mendes',
    recipientEmail: 'carlos@exemplo.br',
  });
  assert.equal(dup.duplicate, true);
  assert.equal(dup.invites.length, 1);

  // Resgata convite criando novo usuário conectado
  const accepted = acceptUserInvite(first.invites, 'SPHERE-ALICE-7788', {
    name: 'Carlos Mendes',
    role: 'Engenheiro Mobile',
    location: 'Porto Alegre, RS',
    userId: 'user-carlos',
  });
  assert.ok(accepted.newUser);
  assert.equal(accepted.newUser?.invitedBy, 'user-1');
  assert.deepEqual(accepted.newUser?.friends, ['user-1']);
  assert.equal(accepted.invites[0].status, 'accepted');

  const stats = getInviteStats(accepted.invites, 'user-1');
  assert.equal(stats.totalSent, 1);
  assert.equal(stats.acceptedCount, 1);
  assert.equal(stats.pendingCount, 0);

  // Impede reutilização de convite já aceito
  const reuse = acceptUserInvite(accepted.invites, 'SPHERE-ALICE-7788', {
    name: 'Outro Nome',
    role: 'Tester',
    location: 'SP',
  });
  assert.equal(reuse.newUser, null);
});

test('Indicações em Vagas: registra indicação única e bloqueia duplicidade por indicador', () => {
  const jobs: JobOpportunity[] = [
    {
      id: 'job-test-1',
      title: 'UI Designer',
      company: 'Estúdio Sul',
      location: 'Remoto',
      modality: 'Remoto',
      level: 'Pleno',
      description: 'Vaga de UI',
      authorId: 'user-3',
      timestamp: 'Hoje',
      applicants: [],
      referrals: [],
    },
  ];

  const okRef = submitJobReferral(jobs, 'job-test-1', {
    referrerId: 'user-1',
    candidateUserId: 'user-2',
    candidateName: 'Roberto Souza',
    candidateContact: 'https://linkedin.com/in/robertosouza',
    note: 'Ótima experiência com sistemas de design.',
  });
  assert.equal(okRef.duplicate, false);
  assert.equal(okRef.jobs[0].referrals?.length, 1);

  const dupRef = submitJobReferral(okRef.jobs, 'job-test-1', {
    referrerId: 'user-1',
    candidateUserId: 'user-2',
    candidateName: 'Roberto Souza',
    note: 'Segunda tentativa repetida',
  });
  assert.equal(dupRef.duplicate, true);
  assert.equal(dupRef.jobs[0].referrals?.length, 1);
});

test('Configuração de Perfil & Links Externos: normaliza URLs seguras e bloqueia XSS/javascript:', () => {
  const rawLinks: UserExternalLink[] = [
    { id: '1', platform: 'GitHub', label: 'Meu GitHub', url: 'https://github.com/usuario' },
    { id: '2', platform: 'Portfólio', label: 'Meu GitHub Dup', url: 'https://github.com/usuario' },
    { id: '3', platform: 'Outro', label: 'Payload Malicioso', url: 'javascript:alert(1)' },
    { id: '4', platform: 'LinkedIn', label: '<b>LinkedIn</b>', url: 'https://linkedin.com/in/teste' },
  ];

  const normalized = normalizeExternalLinks(rawLinks);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].url, 'https://github.com/usuario');
  assert.equal(normalized[1].label, 'LinkedIn');

  assert.equal(
    ExternalLinkSchema.safeParse({
      platform: 'Portfólio',
      label: 'Site',
      url: 'javascript:alert(1)',
    }).success,
    false
  );
  assert.equal(
    JobReferralSchema.safeParse({
      candidateName: '<script>alert(1)</script>',
      note: 'Texto longo válido para teste',
    }).success,
    false
  );
  assert.equal(
    UserInviteSchema.safeParse({
      recipientName: 'Ana Paula',
      recipientEmail: 'ana@exemplo.br',
      personalNote: 'Bem-vinda à rede SocialSphere!',
    }).success,
    true
  );
});
