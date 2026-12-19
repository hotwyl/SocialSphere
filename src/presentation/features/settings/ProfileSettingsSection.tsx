import React, { useState } from 'react';
import { IMaskInput } from 'react-imask';
import { Icon } from '@iconify/react';
import type {
  ExternalLinkPlatform,
  ProfileThemeId,
  User,
  UserExternalLink,
} from '../../../domain/types';
import {
  EXTERNAL_LINK_PLATFORMS,
  normalizeExternalLinks,
  PROFILE_THEMES,
} from '../../../domain/rules/profile';
import { Card } from '../../../shared/components/Card';
import { Button } from '../../../shared/components/Button';
import { Badge } from '../../../shared/components/Badge';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import {
  getCsrfToken,
  sanitizeText,
  sanitizeUrl,
  validateSecureForm,
} from '../../../infrastructure/security/security';
import { useGuardedSubmit } from '../../../application/hooks/requestGuard';
import { ExternalLinkSchema, ProfileEditSchema } from '../../../domain/schemas/socialSchemas';

interface ProfileSettingsSectionProps {
  currentUser: User;
  onSaveProfile: (updatedUser: User) => void;
  onSecurityAlert?: (msg: string) => void;
}

export const ProfileSettingsSection: React.FC<ProfileSettingsSectionProps> = ({
  currentUser,
  onSaveProfile,
  onSecurityAlert,
}) => {
  const [name, setName] = useState(currentUser.name);
  const [handle, setHandle] = useState(currentUser.handle);
  const [role, setRole] = useState(currentUser.role);
  const [location, setLocation] = useState(currentUser.location);
  const [education, setEducation] = useState(currentUser.education || '');
  const [contactPhone, setContactPhone] = useState(currentUser.contactPhone || '');
  const [bio, setBio] = useState(currentUser.bio);
  const [extendedBio, setExtendedBio] = useState(currentUser.extendedBio || '');
  const [profileTheme, setProfileTheme] = useState<ProfileThemeId>(
    currentUser.profileTheme || 'aurora'
  );
  const [songTitle, setSongTitle] = useState(currentUser.profileSong?.title || '');
  const [songArtist, setSongArtist] = useState(currentUser.profileSong?.artist || '');

  const [links, setLinks] = useState<UserExternalLink[]>(currentUser.externalLinks || []);
  const [newPlatform, setNewPlatform] = useState<ExternalLinkPlatform>('Portfólio');
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [linkError, setLinkError] = useState('');
  const [formError, setFormError] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const handleAddExternalLink = () => {
    setLinkError('');
    const secCheck = validateSecureForm({
      values: [newLabel, newUrl],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!secCheck.valid) {
      onSecurityAlert?.(secCheck.reason || 'Link bloqueado pela proteção de segurança.');
      setLinkError(secCheck.reason || 'Link inválido.');
      return;
    }

    const parsed = ExternalLinkSchema.safeParse({
      platform: newPlatform,
      label: newLabel,
      url: newUrl,
    });
    if (!parsed.success) {
      setLinkError(parsed.error.issues[0]?.message || 'Verifique os dados do link.');
      return;
    }

    const cleanUrl = sanitizeUrl(parsed.data.url);
    if (!cleanUrl) {
      setLinkError('Apenas endereços https:// ou http:// seguros são aceitos.');
      return;
    }

    const nextLinks = normalizeExternalLinks([
      ...links,
      {
        id: `lnk-${Date.now()}`,
        platform: parsed.data.platform,
        label: sanitizeText(parsed.data.label),
        url: cleanUrl,
      },
    ]);

    setLinks(nextLinks);
    setNewLabel('');
    setNewUrl('');
    setSavedFeedback(false);
  };

  const handleRemoveLink = (id: string) => {
    setLinks((prev) => prev.filter((item) => item.id !== id));
    setSavedFeedback(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const secCheck = validateSecureForm({
      values: [
        name,
        handle,
        role,
        location,
        education,
        contactPhone,
        bio,
        extendedBio,
        songTitle,
        songArtist,
      ],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!secCheck.valid) {
      setFormError(secCheck.reason || 'Atualização bloqueada por segurança.');
      onSecurityAlert?.(secCheck.reason || 'Atualização bloqueada por segurança.');
      return;
    }

    const normalizedHandle = handle.trim().startsWith('@')
      ? handle.trim()
      : `@${handle.trim()}`;

    const zodResult = ProfileEditSchema.safeParse({
      name,
      handle: normalizedHandle,
      role,
      location,
      education,
      bio,
      extendedBio,
      phoneMask: contactPhone,
    });
    if (!zodResult.success) {
      setFormError(zodResult.error.issues[0]?.message || 'Revise os campos do perfil.');
      return;
    }

    const cleanLinks = normalizeExternalLinks(links);
    const cleanSongTitle = sanitizeText(songTitle);
    const cleanSongArtist = sanitizeText(songArtist);

    guardedSubmit(
      'save_profile_settings',
      `${zodResult.data.name}|${zodResult.data.bio}|${cleanLinks.length}`,
      () => {
        onSaveProfile({
          ...currentUser,
          name: sanitizeText(zodResult.data.name),
          handle: sanitizeText(zodResult.data.handle),
          role: sanitizeText(zodResult.data.role),
          location: sanitizeText(zodResult.data.location),
          education: sanitizeText(zodResult.data.education),
          contactPhone: sanitizeText(contactPhone) || undefined,
          bio: sanitizeText(zodResult.data.bio),
          extendedBio: sanitizeText(zodResult.data.extendedBio) || undefined,
          externalLinks: cleanLinks,
          profileTheme,
          profileSong: cleanSongTitle
            ? { title: cleanSongTitle, artist: cleanSongArtist }
            : undefined,
        });
        setSavedFeedback(true);
      },
      () => onSecurityAlert?.('Perfil salvo recentemente. Aguarde um instante.')
    );
  };

  return (
    <div id="config-perfil-links">
      <Card>
      <div className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Icon icon="lucide:user-cog" className="w-5 h-5 text-brand-500" />
            <span>Configuração do Perfil, Bios &amp; Links Externos</span>
          </h2>
          <Badge variant="default">{links.length}/8 links ativos</Badge>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Personalize sua biografia curta, apresentação profissional completa, tema visual e lista de links externos verificados exibidos no seu perfil público.
        </p>
      </div>

      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        <SecurityFields
          csrfToken={csrfToken}
          honeypot={honeypot}
          onHoneypotChange={setHoneypot}
        />

        {formError && (
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 rounded-xl">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="cfg-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Nome de Exibição *
            </label>
            <input
              id="cfg-name"
              type="text"
              autoComplete="off"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSavedFeedback(false);
              }}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cfg-handle"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Identificador (@handle) *
            </label>
            <input
              id="cfg-handle"
              type="text"
              autoComplete="off"
              value={handle}
              onChange={(e) => {
                setHandle(e.target.value);
                setSavedFeedback(false);
              }}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="cfg-role"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Cargo / Especialidade *
            </label>
            <input
              id="cfg-role"
              type="text"
              autoComplete="off"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setSavedFeedback(false);
              }}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cfg-location"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Cidade / Estado *
            </label>
            <input
              id="cfg-location"
              type="text"
              autoComplete="off"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setSavedFeedback(false);
              }}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="cfg-phone"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              WhatsApp / Contato (IMask)
            </label>
            <IMaskInput
              id="cfg-phone"
              mask="(00) 00000-0000"
              value={contactPhone}
              onAccept={(val) => {
                setContactPhone(String(val));
                setSavedFeedback(false);
              }}
              placeholder="(48) 99999-0000"
              autoComplete="off"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cfg-education"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
          >
            Formação / Instituição &amp; Turma
          </label>
          <input
            id="cfg-education"
            type="text"
            autoComplete="off"
            value={education}
            onChange={(e) => {
              setEducation(e.target.value);
              setSavedFeedback(false);
            }}
            placeholder="Ex.: UFSC · Design & Fotografia (2019)"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="cfg-bio"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Bio Curta (Chamada Principal) *
            </label>
            <textarea
              id="cfg-bio"
              rows={3}
              autoComplete="off"
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                setSavedFeedback(false);
              }}
              placeholder="Resumo direto exibido abaixo do seu nome..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="cfg-extended-bio"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              Bio Detalhada / Trajetória Profissional
            </label>
            <textarea
              id="cfg-extended-bio"
              rows={3}
              autoComplete="off"
              value={extendedBio}
              onChange={(e) => {
                setExtendedBio(e.target.value);
                setSavedFeedback(false);
              }}
              placeholder="Conte sobre experiências, projetos de destaque, áreas de interesse e disponibilidade..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none resize-none"
            />
          </div>
        </div>

        {/* Tema e Música */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Tema Visual do Perfil
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PROFILE_THEMES) as ProfileThemeId[]).map((tid) => {
                const t = PROFILE_THEMES[tid];
                const active = profileTheme === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      setProfileTheme(tid);
                      setSavedFeedback(false);
                    }}
                    className={`p-2 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-blue-600 ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className={`h-3.5 rounded bg-gradient-to-r ${t.bannerClass} mb-1`} />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 block truncate">
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Música Tema do Perfil (MySpace)
            </p>
            <input
              type="text"
              autoComplete="off"
              value={songTitle}
              onChange={(e) => {
                setSongTitle(e.target.value);
                setSavedFeedback(false);
              }}
              placeholder="Nome da música"
              aria-label="Nome da música do perfil"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            />
            <input
              type="text"
              autoComplete="off"
              value={songArtist}
              onChange={(e) => {
                setSongArtist(e.target.value);
                setSavedFeedback(false);
              }}
              placeholder="Artista ou banda"
              aria-label="Artista da música do perfil"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
            />
          </div>
        </div>

        {/* Gerenciador de Lista de Links Externos */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div>
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Icon icon="lucide:link" className="w-4 h-4 text-indigo-500" />
              <span>Lista de Links Externos</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adicione seu portfólio, GitHub, LinkedIn, Instagram ou site pessoal (somente URLs HTTPS/HTTP seguras).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <select
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value as ExternalLinkPlatform)}
              aria-label="Plataforma do link"
              className="sm:col-span-3 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              {EXTERNAL_LINK_PLATFORMS.map((plat) => (
                <option key={plat} value={plat}>
                  {plat}
                </option>
              ))}
            </select>
            <input
              type="text"
              autoComplete="off"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Rótulo (ex: Meu Portfólio)"
              aria-label="Rótulo do link externo"
              className="sm:col-span-4 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
            />
            <input
              type="url"
              autoComplete="off"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://meuportfolio.com.br"
              aria-label="URL do link externo"
              className="sm:col-span-3 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={handleAddExternalLink}
              disabled={links.length >= 8}
              className="sm:col-span-2"
            >
              <Icon icon="lucide:plus" className="w-3.5 h-3.5" />
              <span>Adicionar</span>
            </Button>
          </div>

          {linkError && (
            <p className="text-[11px] font-semibold text-rose-500">{linkError}</p>
          )}

          {links.length > 0 && (
            <div className="space-y-2">
              {links.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <Badge variant="secondary">{item.platform}</Badge>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.url}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveLink(item.id)}
                    aria-label={`Remover link ${item.label}`}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-semibold shrink-0"
                  >
                    Remover
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3">
          {savedFeedback && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5">
              <i className="fas fa-circle-check"></i>
              <span>Perfil, bios e links atualizados</span>
            </span>
          )}
          <button type="submit" className="btn-brand px-5 py-2.5 text-xs">
            <i className="fas fa-save mr-1.5"></i>Salvar Perfil, Bios e Links
          </button>
        </div>
      </form>
      </Card>
    </div>
  );
};
