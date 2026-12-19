# SocialSphere

Plataforma social moderna **100% em português (pt-BR)** estruturada com **Domain-Driven Design (DDD)**, **Clean Architecture**, princípios **SOLID** e **Clean Code**, unindo recursos clássicos e modernos de redes sociais em uma SPA rápida e segura em **React 19 + TypeScript + Vite 6 + Tailwind CSS 4**.

---

## Principais Funcionalidades

- **Feed Cronológico & Expressão**: publicações com enquetes interativas, bandeja de 6 reações (`👍 ❤️ 😂 😮 😢 😡`), **Fios encadeados** (estilo X/Threads/Bluesky), segmentação por **Círculos** (Google+), salvamento em **Coleções & Painéis** (Pinterest) e upload de imagens validado por bytes mágicos.
- **Stories**: visualização sequencial por teclado (`←` / `→` / `Esc`), resposta rápida ao autor e criação com gradiente ou foto validada.
- **Perfis Personalizáveis & Colecionáveis**:
  - Temas visuais e **Música do Perfil** (estilo MySpace) + **Top 8 Amigos**.
  - **Bio Curta**, **Bio Detalhada / Trajetória** e **Lista Dinâmica de Links Externos** (Portfólio, GitHub, LinkedIn, Instagram, YouTube, Site Pessoal).
  - **Selos Colecionáveis** (incluindo o card de escassez **Criador Fundador — 100 vagas**), **Anúncios do Usuário**, mural **Pergunte-me** anônimo/aberto, **Recados** (*scraps*), **Depoimentos**, **Visitantes Recentes** e **Avaliações estilo Orkut**.
- **Amigos, Círculos & Sistema de Convites**: solicitações de amizade, círculos de confiança, formação/turma (Classmates) e **Sistema de Convites** para novos usuários com geração de código/link copiável e ativação imediata.
- **Empregos & Projetos Freelance**: publicação de vagas CLT/PJ e demandas freelance (React Hook Form + Zod + IMask), alternância **Cartões / Tabela Comparativa** (`TanStack Table`), envio/edição de **Propostas** e **Sistema de Indicação de Profissionais**.
- **Analytics & Em Alta (Os Tops)**: métricas consolidadas em tempo real com cache (`TanStack Query`), painel pessoal de alcance, gráficos interativos (**ApexCharts + ECharts**), busca difusa (`Fuse.js`) e rankings para **Posts**, **Vídeos**, **Criadores**, **Comunidades**, **Fórum** e **Vagas**.
- **Comunidades, Fórum & Vídeos**: grupos com **Canais de Transmissão**, status **AO VIVO**, **Fórum Aberto** com editor rico **TipTap**, votação estilo Reddit e marcação de **Melhor Resposta**, além de catálogo **Vídeos & Shorts (9:16)**.
- **Arena de Jogos & Desafios Online**: 6 jogos jogáveis divididos entre **Plataforma com Ranking** (*Salto Aurora* e *Torre Celeste* em HTML5 Canvas), **Duelos Online 1v1** (*Liga 4 Online* e *Perguntados Arena*) e **Sucessos de Outras Redes Sociais** (*2048 Social* e *Palavras em Rede / Termo*), com Pódio Geral, ranking por jogo, desafios com usuários online e selo colecionável *Campeão da Arena*.
- **Mensagens & Negócios**: chat com *Chamar Atenção*, mensagens temporárias de 30s, citação de mensagens, figurinhas, simulação de chamadas voz/vídeo e transferências PIX/WeChat Pay no chat, integrado ao **Marketplace** (**Venda**, **Doação**, **Troca** e **Leilão** com lances ao vivo).

---

## Arquitetura (DDD + Clean Architecture + SOLID)

A organização em `src/` segue separação explícita de responsabilidades e fluxo de dependência voltado para o domínio, sem *over-engineering*:

```text
SocialSphere/
├── index.html                        # Entrypoint HTML com metadados SEO/GEO/AEO & JSON-LD
├── public/                           # Arquivos estáticos públicos (favicon.svg, robots.txt, sitemap.xml)
├── tests/                            # Suíte unitária Node (--test) + UI Vitest / React Testing Library
├── e2e/                              # Suíte end-to-end Playwright
└── src/
    ├── main.tsx                      # Bootstrap React 19 + BrowserRouter + QueryClient + IntlProvider + MotionConfig
    ├── index.css                     # Tailwind CSS 4 + tokens Glassmorphism, Aurora, Neumorphism e Claymorphism
    ├── assets/images/                # Imagens empacotadas localmente pelo Vite
    │
    ├── domain/                       # Camada 1 — Núcleo de Domínio (puro, sem dependência de React ou browser)
    │   ├── types.ts                  # Entidades e Value Objects (User, Post, JobOpportunity, UserInvite, etc.)
    │   ├── navigation.ts             # Tipagem estrita das rotas da aplicação (View union)
    │   ├── rules/                    # Regras e políticas puras de negócio
    │   │   ├── abilities.ts          # Políticas CASL RBAC/ABAC por recurso e autoria
    │   │   ├── analytics.ts          # Consolidação de métricas e rankings Em Alta
    │   │   ├── badges.ts             # Catálogo e coleção/fixação de selos
    │   │   ├── collections.ts        # Painéis salvos, candidaturas, propostas e indicações de vagas
    │   │   ├── communityVoting.ts    # Cálculo e ordenação de votos estilo Reddit
    │   │   ├── forum.ts              # Criação, respostas e melhor resposta do fórum
    │   │   ├── games.ts              # Arena de Jogos, rankings, desafios online e motores Liga 4 / 2048 / Termo
    │   │   ├── invites.ts            # Emissão e resgate de convites para novos usuários
    │   │   ├── marketplace.ts        # Modalidades (venda/doação/troca/leilão) e validação de lances
    │   │   ├── messages.ts           # Mensagens temporárias e formatação de chat
    │   │   ├── profile.ts            # Temas, Top 8 amigos e normalização de links externos
    │   │   ├── questions.ts          # Perguntas anônimas e identificadas no perfil
    │   │   ├── reactions.ts          # Máquina de estado de 6 reações
    │   │   └── socialFeatures.ts     # Fios, círculos, chamadas, pagamentos BRL e vagas de Fundador
    │   └── schemas/
    │       └── socialSchemas.ts      # Contratos Zod com allow-lists e rejeição de payloads XSS/SQLi
    │
    ├── application/                  # Camada 2 — Casos de Uso, Roteamento, Busca & Estado de Interface
    │   ├── store/
    │   │   └── useSocialStore.ts     # Estado global reativo com Zustand
    │   ├── router/
    │   │   └── routeMapper.ts        # Mapeamento bidirecional URL <-> View (React Router 7)
    │   ├── search/
    │   │   └── fuzzySearch.ts        # Busca difusa reutilizável com Fuse.js
    │   └── hooks/
    │       └── requestGuard.ts       # Debounce e guarda de idempotência anti-re-submit
    │
    ├── infrastructure/               # Camada 3 — Adaptadores Externos, Segurança, Dados & Web
    │   ├── data/seed.ts              # Catálogo inicial realista em pt-BR
    │   ├── i18n/pt-BR.json           # Dicionário de mensagens (use-intl)
    │   ├── security/
    │   │   ├── security.ts           # Token CSRF, Honeypot, XSS, SQLi, sanitizeText e sanitizeUrl
    │   │   └── fileValidation.ts     # Validação de upload por extensão (mime) + bytes mágicos (file-type)
    │   ├── adapters/
    │   │   ├── authAdapter.ts        # Cliente Better Auth + sessão local offline quando sem servidor
    │   │   ├── infraAdapters.ts      # Contratos e fallbacks locais de fila e caixa de saída de e-mails
    │   │   ├── logger.ts             # Logger estruturado Pino com redação automática de tokens/senhas
    │   │   ├── rateLimitAdapter.ts   # Limitador de taxa por janela deslizante
    │   │   ├── storageAdapter.ts     # Armazenamento universal Unstorage (localStorage/memória)
    │   │   └── telemetry.ts          # Sentry React opcional ativado somente via VITE_SENTRY_DSN
    │   └── web/
    │       ├── alerts.ts             # Modais e toasts SweetAlert2 com suporte a tema claro/escuro
    │       └── seo.ts                # Metadados dinâmicos SEO, SEM, GEO, AEO e Schema.org JSON-LD
    │
    ├── shared/                       # Elementos Transversais (UI Primitiva & Helpers Gerais)
    │   ├── utils/
    │   │   ├── cn.ts                 # Composição condicional de classes Tailwind (`clsx` + `tailwind-merge`)
    │   │   └── date.ts               # Formatação pt-BR com date-fns
    │   └── components/               # Avatar, Badge, BrandMark, Button, Card, HelpButton, RichTextEditor, etc.
    │
    └── presentation/                 # Camada 4 — Interface e Contextos Delimitados (Bounded Contexts)
        ├── App.tsx                   # Orquestrador raiz + ErrorPage fallback
        ├── layout/                   # Header, LeftSidebar, RightSidebar, Breadcrumb, MobileBottomNav
        └── features/                 # analytics, community, errors, feed, forum, friends, games, jobs,
                                      # landing, marketplace, messages, profile, search, settings, videos
```

---

## Passo a Passo de Instalação e Execução

### Pré-requisitos
- **Node.js 22.6+ ou 24+** (suporte nativo a `--experimental-strip-types` para `node --test`)
- **npm 10+**

### Passo 1: Instalar dependências
```bash
npm install
```

### Passo 2: Configurar variáveis de ambiente (Opcional)
O projeto funciona **100% offline/local** sem necessidade de serviços externos. Caso queira ativar URL pública customizada, servidor Better Auth ou telemetria Sentry:
```bash
cp .env.example .env.local
```
Edite `.env.local` preenchendo apenas as chaves necessárias (nunca versione arquivos `.env*` reais).

### Passo 3: Iniciar em modo de desenvolvimento
```bash
npm run dev
```
Acesse no navegador o endereço exibido (`http://127.0.0.1:3000/`).

### Passo 4: Verificar qualidade de código e formatação
```bash
npm run lint          # Executa tsc --noEmit + ESLint em todo o projeto
npm run format:check  # Confere formatação padrão com Prettier
npm run format        # Formata arquivos automaticamente (opcional)
```
Em clones Git locais, execute `npm run prepare` (caso não tenha rodado na instalação) para habilitar o hook **Husky + lint-staged** em `.husky/pre-commit`.

### Passo 5: Executar todas as suítes de testes automatizados
```bash
npm test
```
O comando executa sequencialmente:
1. **`npm run test:unit`** (`node --test tests/*.test.ts`) — **54 testes** cobrindo regras DDD de domínio, segurança (CSRF, XSS, SQLi, `mime + file-type`), convites, indicações, jogos (motores, ranking e desafios), marketplace, fórum, analytics, SEO e benchmarks de estresse (10 mil a 50 mil operações).
2. **`npm run test:ui`** (`vitest run`) — **4 testes React** em [`tests/stack2Ui.test.tsx`](tests/stack2Ui.test.tsx) com **Vitest + React Testing Library + JSDOM** testando filtros, Tabela Comparativa, Analytics, Arena de Jogos e área de configuração de perfil/links.

Para rodar os testes **Playwright E2E** completos no navegador Chromium:
```bash
npm run build
npm run test:e2e
```

### Passo 6: Compilar build de produção e pré-visualizar
```bash
npm run build
npm run preview
```

---

## Segurança e Conformidade Global (LGPD · GDPR · CCPA · POPIA)

- **Formulários protegidos**: `autoComplete="off"`, token **CSRF** em tempo constante, campo oculto **Honeypot** (`SecurityFields`), validação **Zod** + sanitização anti-**XSS / SQL Injection**, guarda contra reenvios duplicados (`useGuardedSubmit`) e limitador por janela deslizante (`checkLocalRateLimit`).
- **Links e Uploads seguros**: `sanitizeUrl` bloqueia `javascript:`, `vbscript:` e `data:text/html`; uploads de imagens no Feed e Stories verificam a assinatura binária real via `file-type` + `mime` (`readValidatedImageDataUrl`), bloqueando SVG XSS e extensões adulteradas.
- **Autorização (CASL)**: ações de edição/exclusão de posts, anúncios e vagas verificam autoria via `defineAbilitiesFor` e `canManageOwnedItem`.
- **Privacidade**: gerenciamento granular de cookies, direito de recusar venda/compartilhamento (CCPA), restrição de tratamento (GDPR/POPIA), exportação em **JSON** e anonimização completa de conta.

---

## Créditos e Licença

Sistema desenvolvido pelo desenvolvedor **HOTWYL | WILLFROMBRASIL**.
Distribuído sob a licença [MIT](LICENSE).
