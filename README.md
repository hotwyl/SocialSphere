# SocialSphere

Rede social moderna em **pt-BR** que reúne o melhor de MSN, Orkut, Facebook, Twitter e Instagram: feed, stories, enquetes, comunidades com fóruns, recados, depoimentos, mensagens, amigos, marketplace e vídeos.

## Tecnologias
React 19 · TypeScript · Vite 6 · Tailwind CSS 4 · SweetAlert2 · Font Awesome 6

## Como executar
```bash
npm install
npm run dev      # desenvolvimento
npm run build    # build de produção
npm run lint     # checagem de tipos
npm test         # testes automatizados (Node 22.6+/24)
```

## Estrutura
- `components/` — páginas e UI por domínio (feed, profile, community, friends, marketplace, videos, messages, search, settings, landing, errors, layout, ui)
- `utils/` — `security.ts` (XSS, SQLi, CSRF, Honeypot), `requestGuard.ts` (debounce e anti-duplicidade), `alerts.ts` (SweetAlert2), `seo.ts` (meta tags e JSON-LD)
- `navigation.ts` — rotas (`View`), incluindo páginas de erro 403/404/429/500
- `public/` — `robots.txt`
- `tests/` — testes automatizados

## Recursos
- **SEO/GEO/AEO/SEM**: meta tags dinâmicas, Open Graph, JSON-LD (Organization, WebApplication, FAQPage), `robots.txt`.
- **Segurança**: filtros XSS e SQL Injection, token CSRF, Honeypot, `autocomplete="off"`, debounce, bloqueio de reenvio duplicado e após recarregar.
- **Privacidade**: banner de cookies e termos conforme LGPD, GDPR, CCPA e POPIA.
- **UX/UI**: tema claro/escuro, glassmorphism/aurora, mobile first, breadcrumb, botões de ajuda, tooltips, overlay de carregamento, páginas de erro.
- Rodapé: sistema desenvolvido pelo desenvolvedor HOTWYL | WILLFROMBRASIL.

## Testes
`tests/security.test.ts` cobre CSRF, XSS, SQL Injection, sanitização de URL, Honeypot e carga de validação.

## Licença
[MIT](LICENSE) © 2026 HOTWYL | WILLFROMBRASIL
