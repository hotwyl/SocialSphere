import { z } from 'zod';
import { hasSqlInjectionPattern, hasXssPattern } from '../../infrastructure/security/security.ts';

const safeTextField = (label: string, minLen: number, maxLen: number) =>
  z
    .string()
    .trim()
    .min(minLen, `${label} precisa ter pelo menos ${minLen} caractere(s).`)
    .max(maxLen, `${label} deve ter no máximo ${maxLen} caracteres.`)
    .refine((val) => !hasXssPattern(val) && !hasSqlInjectionPattern(val), {
      message: `${label} contém padrões bloqueados pela proteção contra XSS/SQLi.`,
    });

export const JobAdFormSchema = z.object({
  opportunityKind: z.enum(['emprego', 'freelance']),
  title: safeTextField('Título', 4, 120),
  company: safeTextField('Empresa ou Cliente', 2, 80),
  location: safeTextField('Localização', 2, 80).or(z.literal('')),
  modality: z.enum(['Remoto', 'Híbrido', 'Presencial']),
  level: safeTextField('Nível ou Regime', 2, 50),
  category: z.enum([
    'Tecnologia',
    'Design & Produto',
    'Fotografia & Arte',
    'Marketing & Conteúdo',
    'Mercado & Negócios',
  ]),
  budgetOrSalary: z
    .string()
    .trim()
    .max(60, 'Valor deve ter no máximo 60 caracteres.')
    .refine((val) => !val || (!hasXssPattern(val) && !hasSqlInjectionPattern(val)), {
      message: 'Valor contém conteúdo não permitido.',
    }),
  skillsInput: z
    .string()
    .trim()
    .max(160, 'Lista de habilidades muito longa.')
    .refine((val) => !val || (!hasXssPattern(val) && !hasSqlInjectionPattern(val)), {
      message: 'Habilidades contêm padrões não permitidos.',
    }),
  description: safeTextField('Descrição e Entregáveis', 10, 2000),
});

export type JobAdFormValues = z.infer<typeof JobAdFormSchema>;

export const JobProposalFormSchema = z.object({
  proposedRate: z
    .string()
    .trim()
    .max(60, 'Valor proposto deve ter no máximo 60 caracteres.')
    .refine((val) => !val || (!hasXssPattern(val) && !hasSqlInjectionPattern(val)), {
      message: 'Valor contém conteúdo inválido.',
    }),
  message: safeTextField('Apresentação e Experiência', 10, 1500),
});

export type JobProposalFormValues = z.infer<typeof JobProposalFormSchema>;

export const ProfileEditSchema = z.object({
  name: safeTextField('Nome completo', 2, 80),
  handle: safeTextField('@handle', 2, 40),
  role: safeTextField('Cargo / Atuação', 2, 80),
  location: safeTextField('Cidade / País', 2, 80),
  education: safeTextField('Formação / Turma', 2, 120).or(z.literal('')),
  bio: safeTextField('Biografia curta', 4, 400),
  extendedBio: safeTextField('Apresentação detalhada', 4, 1500).or(z.literal('')),
  phoneMask: z.string().trim().max(24).optional(),
});

export const ExternalLinkSchema = z.object({
  platform: z.enum([
    'Portfólio',
    'GitHub',
    'LinkedIn',
    'Instagram',
    'YouTube',
    'Site Pessoal',
    'Outro',
  ]),
  label: safeTextField('Rótulo do link', 2, 50),
  url: z
    .string()
    .trim()
    .url('Informe uma URL válida começando com https:// ou http://.')
    .refine(
      (val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      },
      { message: 'Apenas links https:// ou http:// são permitidos.' }
    ),
});

export const UserInviteSchema = z.object({
  recipientName: safeTextField('Nome do convidado', 2, 80),
  recipientEmail: z
    .string()
    .trim()
    .email('Informe um e-mail válido.')
    .or(z.literal('')),
  personalNote: safeTextField('Mensagem de convite', 4, 280).or(z.literal('')),
});

export const AcceptInviteSchema = z.object({
  code: safeTextField('Código de convite', 6, 40),
  name: safeTextField('Seu nome', 2, 80),
  role: safeTextField('Área ou profissão', 2, 80),
  location: safeTextField('Cidade / Estado', 2, 80),
});

export const JobReferralSchema = z.object({
  candidateUserId: z.string().trim().max(60).optional(),
  candidateName: safeTextField('Nome do profissional indicado', 2, 80),
  candidateContact: safeTextField('Contato ou portfólio', 2, 120).or(z.literal('')),
  note: safeTextField('Motivo da indicação', 8, 500),
});

export const GameChallengeSchema = z.object({
  gameId: z.enum([
    'plataforma-salto',
    'plataforma-torre',
    'duelo-liga4',
    'duelo-trivia',
    'social-2048',
    'social-termo',
  ]),
  opponentId: safeTextField('Oponente', 2, 60),
  stakeLabel: safeTextField('Título da disputa', 3, 60),
  message: safeTextField('Recado de desafio', 4, 240),
});

export const FileUploadPolicySchema = z.object({
  fileName: z.string().min(1).max(160),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024, 'Arquivo excede o limite de 5 MB.'),
});

export const CommunityEventSchema = z.object({
  title: safeTextField('Título do evento', 4, 100),
  description: safeTextField('Descrição do evento', 8, 600),
  dateLabel: safeTextField('Data', 2, 40),
  timeLabel: safeTextField('Horário', 2, 20),
  location: safeTextField('Local ou link', 2, 100),
  modality: z.enum(['Presencial', 'Online']),
  category: z.enum(['Encontro', 'Workshop', 'Live & Talk', 'Reencontro de Turma', 'Cultural']),
});

export const LocalWhisperSchema = z.object({
  city: safeTextField('Cidade', 2, 60),
  text: safeTextField('Mensagem local', 4, 280),
  topicTag: z
    .string()
    .trim()
    .max(24, 'Tag deve ter no máximo 24 caracteres.')
    .refine((val) => !val || (!hasXssPattern(val) && !hasSqlInjectionPattern(val)), {
      message: 'Tag contém conteúdo não permitido.',
    }),
});

export const CommunityNoteSchema = z.object({
  text: safeTextField('Nota de contexto', 8, 320),
});

export const UserSkillSchema = z.object({
  name: safeTextField('Competência', 2, 40),
});

export const GroupChatSchema = z.object({
  groupName: safeTextField('Nome do grupo', 3, 60),
  memberIds: z.array(z.string().min(1)).min(2, 'Selecione pelo menos 2 amigos para criar um grupo.'),
});
