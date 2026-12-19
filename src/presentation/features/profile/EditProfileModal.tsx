import React, { useState, useEffect } from 'react';
import type { ExternalLinkPlatform, ProfileThemeId, User, UserExternalLink } from '../../../domain/types';
import { UserStatus } from '../../../domain/types';
import { CURATED_GALLERY } from '../../../infrastructure/data/seed';
import { EXTERNAL_LINK_PLATFORMS, normalizeExternalLinks, PROFILE_THEMES } from '../../../domain/rules/profile';
import { Card } from '../../../shared/components/Card';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText, sanitizeUrl } from '../../../infrastructure/security/security';

interface EditProfileModalProps {
  user: User;
  onClose: () => void;
  onSave: (updatedUser: User) => void;
  onSecurityAlert: (msg: string) => void;
}

const InputField: React.FC<{
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  name: string;
  placeholder?: string;
  isTextarea?: boolean;
}> = ({ label, value, onChange, name, placeholder, isTextarea }) => (
  <div>
    <label htmlFor={name} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
      {label}
    </label>
    {isTextarea ? (
      <textarea
        id={name}
        name={name}
        autoComplete="off"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={3}
        className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none resize-none"
      />
    ) : (
      <input
        type="text"
        id={name}
        name={name}
        autoComplete="off"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
      />
    )}
  </div>
);

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  user,
  onClose,
  onSave,
  onSecurityAlert,
}) => {
  const [formData, setFormData] = useState<User>(user);
  const [songTitle, setSongTitle] = useState(user.profileSong?.title || '');
  const [songArtist, setSongArtist] = useState(user.profileSong?.artist || '');
  const [extLinks, setExtLinks] = useState<UserExternalLink[]>(user.externalLinks || []);
  const [newLinkPlatform, setNewLinkPlatform] = useState<ExternalLinkPlatform>('Portfólio');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState('');
  const csrfToken = getCsrfToken();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setError('');
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError('O nome do perfil não pode ficar vazio.');
      return;
    }

    const check = validateSecureForm({
      values: [
        formData.name,
        formData.role,
        formData.location,
        formData.education || '',
        formData.bio,
        formData.extendedBio || '',
        formData.avatar,
        formData.coverPhoto,
        songTitle,
        songArtist,
      ],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      setError(check.reason || 'Alteração bloqueada por segurança.');
      onSecurityAlert(check.reason || 'Alteração bloqueada por segurança.');
      return;
    }

    const cleanSongTitle = sanitizeText(songTitle);
    const cleanSongArtist = sanitizeText(songArtist);

    onSave({
      ...formData,
      name: sanitizeText(formData.name),
      bio: sanitizeText(formData.bio),
      extendedBio: sanitizeText(formData.extendedBio || '') || undefined,
      externalLinks: normalizeExternalLinks(extLinks),
      location: sanitizeText(formData.location),
      role: sanitizeText(formData.role),
      education: sanitizeText(formData.education || ''),
      avatar: formData.avatar ? sanitizeUrl(formData.avatar) : '',
      coverPhoto: formData.coverPhoto ? sanitizeUrl(formData.coverPhoto) : user.coverPhoto,
      profileSong: cleanSongTitle ? { title: cleanSongTitle, artist: cleanSongArtist } : undefined,
    });
  };

  const handleQuickAddLink = () => {
    const safeUrl = sanitizeUrl(newLinkUrl);
    const cleanLbl = sanitizeText(newLinkLabel);
    if (!safeUrl || !cleanLbl) {
      setError('Informe um rótulo e uma URL https:// ou http:// válida para o link.');
      return;
    }
    setError('');
    setExtLinks((prev) =>
      normalizeExternalLinks([
        ...prev,
        { id: `lnk-${Date.now()}`, platform: newLinkPlatform, label: cleanLbl, url: safeUrl },
      ])
    );
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto animate-fade-in">
        <div onClick={(e) => e.stopPropagation()}>
          <form onSubmit={handleSubmit} autoComplete="off">
            <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />

            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">Editar Perfil</h2>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                aria-label="Fechar modal"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            {error && (
              <p className="mb-4 text-xs font-semibold text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 rounded-xl">
                {error}
              </p>
            )}

            <div className="space-y-4">
              <InputField label="Nome" name="name" value={formData.name} onChange={handleChange} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Profissão / Título" name="role" value={formData.role} onChange={handleChange} placeholder="Ex.: Fotógrafa" />
                <InputField label="Localização" name="location" value={formData.location} onChange={handleChange} placeholder="Ex.: São Paulo, SP" />
              </div>
              <InputField
                label="Instituição / Turma (Classmates)"
                name="education"
                value={formData.education || ''}
                onChange={handleChange}
                placeholder="Ex.: USP · Ciência da Computação (2019)"
              />
              <InputField label="Biografia Curta" name="bio" value={formData.bio} onChange={handleChange} isTextarea />
              <InputField
                label="Bio Detalhada / Resumo Profissional"
                name="extendedBio"
                value={formData.extendedBio || ''}
                onChange={handleChange}
                placeholder="Descreva projetos, formação e experiências..."
                isTextarea
              />

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Links Externos ({extLinks.length}/8)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={newLinkPlatform}
                    onChange={(e) => setNewLinkPlatform(e.target.value as ExternalLinkPlatform)}
                    aria-label="Plataforma do link no modal"
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    {EXTERNAL_LINK_PLATFORMS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    autoComplete="off"
                    value={newLinkLabel}
                    onChange={(e) => setNewLinkLabel(e.target.value)}
                    placeholder="Rótulo"
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    autoComplete="off"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleQuickAddLink}
                  className="px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  + Adicionar Link
                </button>
                {extLinks.map((lnk) => (
                  <div key={lnk.id} className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg">
                    <span className="truncate">{lnk.platform}: {lnk.label}</span>
                    <button
                      type="button"
                      onClick={() => setExtLinks((prev) => prev.filter((item) => item.id !== lnk.id))}
                      className="text-rose-500 font-semibold ml-2"
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Status MSN</label>
                <div className="grid grid-cols-3 gap-2">
                  {[UserStatus.Online, UserStatus.Away, UserStatus.Offline].map((st) => (
                    <button
                      type="button"
                      key={st}
                      onClick={() => setFormData((prev) => ({ ...prev, status: st }))}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                        formData.status === st
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Foto de Capa</label>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  {CURATED_GALLERY.slice(3, 6).map((item) => (
                    <button
                      type="button"
                      key={item.url}
                      onClick={() => setFormData((prev) => ({ ...prev, coverPhoto: item.url }))}
                      className={`h-14 rounded-lg overflow-hidden border-2 transition-colors ${
                        formData.coverPhoto === item.url ? 'border-blue-600' : 'border-transparent'
                      }`}
                      title={item.label}
                    >
                      <img src={item.url} alt={item.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  name="coverPhoto"
                  autoComplete="off"
                  value={formData.coverPhoto}
                  onChange={handleChange}
                  placeholder="Ou cole uma URL segura (https://...)..."
                  className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <InputField
                label="URL do Avatar (opcional — vazio usa monograma)"
                name="avatar"
                value={formData.avatar}
                onChange={handleChange}
                placeholder="https://..."
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tema Visual do Perfil (estilo MySpace)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(Object.keys(PROFILE_THEMES) as ProfileThemeId[]).map((themeId) => {
                    const t = PROFILE_THEMES[themeId];
                    const active = (formData.profileTheme || 'aurora') === themeId;
                    return (
                      <button
                        key={themeId}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, profileTheme: themeId }))}
                        className={`p-2 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-blue-600 ring-2 ring-blue-500/20'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className={`h-4 rounded-md bg-gradient-to-r ${t.bannerClass} mb-1`} />
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 block truncate">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField
                  label="Música do Perfil (MySpace)"
                  name="songTitle"
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  placeholder="Ex.: Águas de Março"
                />
                <InputField
                  label="Artista / Banda"
                  name="songArtist"
                  value={songArtist}
                  onChange={(e) => setSongArtist(e.target.value)}
                  placeholder="Ex.: Tom & Elis"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold px-4 py-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="bg-blue-600 text-white text-sm font-semibold px-5 py-2 rounded-xl hover:bg-blue-700 transition-colors"
              >
                Salvar Alterações
              </button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
};
