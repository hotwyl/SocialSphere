import React, { useState, useEffect } from 'react';
import type { User } from '../../types';
import { UserStatus } from '../../types';
import { CURATED_GALLERY } from '../../constants';
import { Card } from '../ui/Card';
import { SecurityFields } from '../ui/SecurityFields';
import { getCsrfToken, validateSecureForm, sanitizeText, sanitizeUrl } from '../../utils/security';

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
      values: [formData.name, formData.role, formData.location, formData.bio, formData.avatar, formData.coverPhoto],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      setError(check.reason || 'Alteração bloqueada por segurança.');
      onSecurityAlert(check.reason || 'Alteração bloqueada por segurança.');
      return;
    }

    onSave({
      ...formData,
      name: sanitizeText(formData.name),
      bio: sanitizeText(formData.bio),
      location: sanitizeText(formData.location),
      role: sanitizeText(formData.role),
      avatar: formData.avatar ? sanitizeUrl(formData.avatar) : '',
      coverPhoto: formData.coverPhoto ? sanitizeUrl(formData.coverPhoto) : user.coverPhoto,
    });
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
              <InputField label="Biografia" name="bio" value={formData.bio} onChange={handleChange} isTextarea />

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
