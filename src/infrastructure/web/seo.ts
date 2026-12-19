import { useEffect } from 'react';
import type { View } from '../../domain/navigation';
import type { User, Community } from '../../domain/types';
import { getGameById } from '../../domain/rules/games.ts';
import type { BreadcrumbItem } from '../../presentation/layout/Breadcrumb';

interface PageSeoConfig {
  title: string;
  description: string;
  keywords: string;
  schemaType: 'WebPage' | 'ProfilePage' | 'CollectionPage' | 'SearchResultsPage' | 'ContactPage';
  pathSegment: string;
  noIndex?: boolean;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setDynamicJsonLd(id: string, data: Record<string, unknown>) {
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function resolvePageSeo(params: {
  hasEnteredApp: boolean;
  view: View;
  users: User[];
  communities: Community[];
}): PageSeoConfig {
  if (!params.hasEnteredApp) {
    return {
      title: 'SocialSphere – Rede Social, Comunidades, Chat e Recados',
      description:
        'Conecte-se em comunidades com fóruns, recados, depoimentos, chat instantâneo, stories e marketplace seguro no SocialSphere.',
      keywords: 'SocialSphere, rede social, comunidades, fóruns, recados, depoimentos, chat, LGPD, GDPR, CCPA, POPIA',
      schemaType: 'WebPage',
      pathSegment: '/',
    };
  }

  switch (params.view.type) {
    case 'feed':
      return {
        title: 'Feed de Notícias e Stories | SocialSphere',
        description:
          'Acompanhe publicações em tempo real, stories, enquetes da comunidade e conversas com amigos no SocialSphere.',
        keywords: 'feed social, stories, enquetes, publicações, amigos, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/feed',
      };
    case 'profile': {
      const profileUserId = params.view.userId;
      const target = params.users.find((u) => u.id === profileUserId);
      const name = target ? target.name : 'Perfil';
      return {
        title: `${name} (${target?.handle || 'Perfil'}) | SocialSphere`,
        description: target
          ? `Conheça o perfil de ${target.name}, ${target.role} em ${target.location}. Veja publicações, recados, depoimentos e avaliações.`
          : 'Perfil de membro na comunidade SocialSphere.',
        keywords: `${name}, perfil social, recados, depoimentos, SocialSphere`,
        schemaType: 'ProfilePage',
        pathSegment: `/perfil/${profileUserId}`,
      };
    }
    case 'communities': {
      const targetCommunityId = params.view.communityId;
      const comm = targetCommunityId
        ? params.communities.find((c) => c.id === targetCommunityId)
        : null;
      return {
        title: comm ? `${comm.name} – Comunidade | SocialSphere` : 'Comunidades e Fóruns Temáticos | SocialSphere',
        description: comm
          ? `${comm.description} Participe dos tópicos e debates em ${comm.name} no SocialSphere.`
          : 'Explore grupos temáticos com fóruns organizados, crie novas comunidades e troque experiências no SocialSphere.',
        keywords: 'comunidades online, fóruns, grupos temáticos, discussões, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: comm ? `/comunidades/${comm.id}` : '/comunidades',
      };
    }
    case 'forum':
      return {
        title: 'Fórum Aberto de Debates e Dúvidas | SocialSphere',
        description:
          'Participe de discussões abertas por categoria, vote nas melhores respostas e tire dúvidas na comunidade SocialSphere.',
        keywords: 'fórum, perguntas e respostas, debates, tecnologia, fotografia, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/forum',
      };
    case 'friends':
      return {
        title: 'Amigos e Conexões | SocialSphere',
        description:
          'Gerencie solicitações de amizade, encontre pessoas com interesses em comum e inicie conversas diretas no SocialSphere.',
        keywords: 'amigos, solicitações de amizade, conexões sociais, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/amigos',
      };
    case 'messages':
      return {
        title: 'Mensagens Instantâneas e Chat | SocialSphere',
        description:
          'Converse ao vivo com seus amigos, envie mensagens diretas e use o clássico Chamar Atenção no chat do SocialSphere.',
        keywords: 'mensagens instantâneas, chat online, chamar atenção, conversas, SocialSphere',
        schemaType: 'ContactPage',
        pathSegment: '/mensagens',
      };
    case 'marketplace':
      return {
        title: 'Marketplace Comunitário | SocialSphere',
        description:
          'Compre, doe, troque ou participe de leilões entre membros da comunidade SocialSphere com negociação direta pelo chat.',
        keywords: 'marketplace, classificados, doações, trocas, leilões, comunidade, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/marketplace',
      };
    case 'jobs':
      return {
        title: 'Empregos & Projetos Freelance | SocialSphere',
        description:
          'Anuncie vagas CLT/PJ e projetos freelance sob demanda, envie propostas comerciais e gerencie candidaturas na SocialSphere.',
        keywords: 'empregos, freelances, vagas remotas, projetos freelance, candidaturas, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/empregos',
      };
    case 'analytics':
      return {
        title: 'Analytics & Em Alta (Os Tops) | SocialSphere',
        description:
          'Acompanhe métricas de engajamento em tempo real, alcance do seu perfil e o ranking Em Alta de posts, vídeos, criadores e comunidades.',
        keywords: 'analytics, em alta, trending, tops, métricas de engajamento, ranking, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/analytics',
      };
    case 'videos':
      return {
        title: 'Vídeos, Shorts e Transmissões Ao Vivo | SocialSphere',
        description:
          'Assista a bastidores, Shorts verticais com duetos, tutoriais e salas de transmissão ao vivo interativas no SocialSphere.',
        keywords: 'vídeos online, shorts, reels, transmissão ao vivo, duetos, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/videos',
      };
    case 'events':
      return {
        title: 'Eventos, Reencontros & Mural Local | SocialSphere',
        description:
          'Confirme presença em encontros comunitários, reencontros de turma e acompanhe o mural anônimo da sua cidade no SocialSphere.',
        keywords: 'eventos, rsvp, reencontro de turma, mural local, comunidade, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: '/eventos',
      };
    case 'games': {
      const targetGame = params.view.gameId ? getGameById(params.view.gameId) : undefined;
      return {
        title: targetGame
          ? `${targetGame.title} – Arena de Jogos | SocialSphere`
          : 'Arena de Jogos, Ranking e Duelos Online | SocialSphere',
        description: targetGame
          ? `${targetGame.description} Inspire-se em ${targetGame.inspiredBy} e dispute o ranking entre usuários no SocialSphere.`
          : 'Jogue jogos de plataforma com ranking entre usuários, desafie membros online em duelos 1v1 e curta sucessos populares das redes sociais.',
        keywords:
          'jogos online, jogos de plataforma, ranking entre jogadores, desafio 1v1, 2048, liga 4, termo, quiz, SocialSphere',
        schemaType: 'CollectionPage',
        pathSegment: targetGame ? `/jogos/${targetGame.id}` : '/jogos',
      };
    }
    case 'settings':
      return {
        title: 'Configurações, Tema e Privacidade Global | SocialSphere',
        description:
          'Gerencie notificações, alterne tema claro/escuro e controle seus direitos de privacidade LGPD, GDPR, CCPA e POPIA.',
        keywords: 'configurações, privacidade, LGPD, GDPR, CCPA, POPIA, exportação JSON, tema escuro',
        schemaType: 'WebPage',
        pathSegment: '/configuracoes',
      };
    case 'hashtag':
      return {
        title: `#${params.view.tag} – Publicações | SocialSphere`,
        description: `Veja todas as publicações e conversas marcadas com #${params.view.tag} na comunidade SocialSphere.`,
        keywords: `${params.view.tag}, hashtag, publicações, SocialSphere`,
        schemaType: 'SearchResultsPage',
        pathSegment: `/hashtag/${encodeURIComponent(params.view.tag)}`,
      };
    case 'search':
      return {
        title: `Busca: "${params.view.query}" | SocialSphere`,
        description: `Resultados de pessoas, posts, comunidades e anúncios para "${params.view.query}" no SocialSphere.`,
        keywords: `busca, ${params.view.query}, SocialSphere`,
        schemaType: 'SearchResultsPage',
        pathSegment: `/busca`,
        noIndex: true,
      };
    case 'error':
      return {
        title: `Erro ${params.view.code} | SocialSphere`,
        description: `Página de orientação para erro ${params.view.code} no SocialSphere.`,
        keywords: `erro ${params.view.code}, ajuda, SocialSphere`,
        schemaType: 'WebPage',
        pathSegment: `/erro/${params.view.code}`,
        noIndex: true,
      };
  }
}

export function usePageSeo(params: {
  hasEnteredApp: boolean;
  view: View;
  users: User[];
  communities: Community[];
  breadcrumbs: BreadcrumbItem[];
}) {
  const { hasEnteredApp, view, users, communities, breadcrumbs } = params;

  useEffect(() => {
    const seo = resolvePageSeo({ hasEnteredApp, view, users, communities });
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const canonicalUrl = `${origin}${seo.pathSegment}`;

    document.title = seo.title;
    setMetaTag('name', 'description', seo.description);
    setMetaTag('name', 'keywords', seo.keywords);
    setMetaTag(
      'name',
      'robots',
      seo.noIndex
        ? 'noindex, follow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    setMetaTag('property', 'og:title', seo.title);
    setMetaTag('property', 'og:description', seo.description);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('name', 'twitter:title', seo.title);
    setMetaTag('name', 'twitter:description', seo.description);
    setCanonical(canonicalUrl);

    // Schema.org JSON-LD dinâmico por página (SEO, GEO e AEO)
    const breadcrumbList = {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.label,
        item: index === 0 ? `${origin}/` : canonicalUrl,
      })),
    };

    setDynamicJsonLd('socialsphere-dynamic-jsonld', {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': seo.schemaType,
          name: seo.title,
          description: seo.description,
          inLanguage: 'pt-BR',
          url: canonicalUrl,
          isPartOf: {
            '@type': 'WebSite',
            name: 'SocialSphere',
            url: `${origin}/`,
          },
        },
        breadcrumbList,
      ],
    });
  }, [hasEnteredApp, view, users, communities, breadcrumbs]);
}
