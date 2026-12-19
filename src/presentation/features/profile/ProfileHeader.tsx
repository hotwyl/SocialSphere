import React, { useEffect, useRef, useState } from 'react';
import type { Community, User } from '../../../domain/types';
import { UserStatus } from '../../../domain/types';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { SecurityFields } from '../../../shared/components/SecurityFields';
import { PROFILE_THEMES } from '../../../domain/rules/profile';
import { getBadgeById } from '../../../domain/rules/badges';
import {
  computeAffinityScore,
  computeDegreesOfSeparation,
  hasSharedEducation,
} from '../../../domain/rules/networkGraph';
import { getCsrfToken, sanitizeText, sanitizeUrl, validateSecureForm } from '../../../infrastructure/security/security';
import { UserSkillSchema } from '../../../domain/schemas/socialSchemas';
import { Icon } from '@iconify/react';
import type { ExternalLinkPlatform, ProfileBadge } from '../../../domain/types';

interface ProfileHeaderProps {
  user: User;
  currentUser?: User;
  users?: User[];
  communities?: Community[];
  isCurrentUser: boolean;
  isFriend: boolean;
  onEdit: () => void;
  onOpenSettings?: () => void;
  onToggleFriend: () => void;
  onMessage: () => void;
  onToggleFan?: () => void;
  onSendLuv?: () => void;
  onAddSkill?: (skillName: string) => void;
  onRemoveSkill?: (skillName: string) => void;
  onEndorseSkill?: (skillName: string) => void;
  onSecurityAlert?: (msg: string) => void;
}

const LINK_ICONS: Record<ExternalLinkPlatform, string> = {
  Portfólio: 'lucide:briefcase',
  GitHub: 'lucide:github',
  LinkedIn: 'lucide:linkedin',
  Instagram: 'lucide:instagram',
  YouTube: 'lucide:youtube',
  'Site Pessoal': 'lucide:globe',
  Outro: 'lucide:external-link',
};

const statusStyles: Record<UserStatus, { dot: string; text: string }> = {
  [UserStatus.Online]: { dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  [UserStatus.Away]: { dot: 'bg-amber-400', text: 'text-amber-700 dark:text-amber-400' },
  [UserStatus.Offline]: { dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400' },
};

const Stat: React.FC<{ value: number; label: string }> = ({ value, label }) => (
  <div>
    <p className="text-xl font-display font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
      {value.toLocaleString('pt-BR')}
    </p>
    <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
  </div>
);

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  user,
  currentUser,
  users = [],
  communities = [],
  isCurrentUser,
  isFriend,
  onEdit,
  onOpenSettings,
  onToggleFriend,
  onMessage,
  onToggleFan,
  onSendLuv,
  onAddSkill,
  onRemoveSkill,
  onEndorseSkill,
  onSecurityAlert,
}) => {
  const st = statusStyles[user.status];
  const theme = PROFILE_THEMES[user.profileTheme || 'aurora'];
  const [isPlayingSong, setIsPlayingSong] = useState(false);
  const [newSkillDraft, setNewSkillDraft] = useState('');
  const [skillHoneypot, setSkillHoneypot] = useState('');
  const audioTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const csrfToken = getCsrfToken();

  const equippedBadges = (user.equippedBadges || [])
    .map((id) => getBadgeById(id))
    .filter((b): b is ProfileBadge => Boolean(b));

  const isFan = currentUser ? (user.fans || []).includes(currentUser.id) : false;
  const hasSentLuv = currentUser ? (user.luvsBy || []).includes(currentUser.id) : false;
  const degreeInfo =
    !isCurrentUser && currentUser && users.length > 0
      ? computeDegreesOfSeparation(users, currentUser.id, user.id)
      : null;
  const affinityInfo =
    !isCurrentUser && currentUser
      ? computeAffinityScore({ currentUser, targetUser: user, communities })
      : null;
  const sameClass = !isCurrentUser && currentUser ? hasSharedEducation(currentUser, user) : false;

  useEffect(() => {
    if (!isPlayingSong) {
      if (audioTimerRef.current) {
        window.clearInterval(audioTimerRef.current);
        audioTimerRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const notes = [261.63, 329.63, 392.0, 493.88];
      let step = 0;

      const playTone = () => {
        if (ctx.state === 'closed') return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = notes[step % notes.length];
        step += 1;
        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.025, ctx.currentTime + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
      };

      playTone();
      audioTimerRef.current = window.setInterval(playTone, 650);
    } catch {
      // Fallback silencioso caso o navegador bloqueie Web Audio
    }

    return () => {
      if (audioTimerRef.current) {
        window.clearInterval(audioTimerRef.current);
        audioTimerRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [isPlayingSong]);

  const handleAddSkillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddSkill || !newSkillDraft.trim()) return;
    const check = validateSecureForm({
      values: [newSkillDraft],
      csrfToken,
      honeypotValue: skillHoneypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Competência bloqueada por segurança.');
      return;
    }
    const parsed = UserSkillSchema.safeParse({ name: newSkillDraft });
    if (!parsed.success) {
      onSecurityAlert?.(parsed.error.issues[0]?.message || 'Nome de competência inválido.');
      return;
    }
    onAddSkill(sanitizeText(parsed.data.name));
    setNewSkillDraft('');
    setSkillHoneypot('');
  };

  return (
    <div className={`bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden transition-colors ${theme.borderClass}`}>
      <div className={`h-44 sm:h-56 relative bg-gradient-to-br ${theme.bannerClass}`}>
        {user.coverPhoto && (
          <img
            src={user.coverPhoto}
            alt={`Capa de ${user.name}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        <div className="absolute -bottom-14 left-6">
          <Avatar
            src={user.avatar}
            alt={user.name}
            size="xl"
            status={user.status}
            hasStory={user.hasStory}
            bgClass={user.avatarBg}
          />
        </div>
      </div>

      <div className="pt-16 pb-6 px-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-slate-100">
                {user.name}
              </h1>
              {user.isFounder && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[11px] font-bold shadow-xs">
                  <i className="fas fa-crown text-[10px]"></i>
                  <span>Criador Fundador</span>
                </span>
              )}
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.text}`}>
                <span className={`w-2 h-2 rounded-full ${st.dot}`}></span>
                <span>{user.status}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span>{user.handle}</span>
              {user.role && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{user.role}</span>
                </>
              )}
              {user.location && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{user.location}</span>
                </>
              )}
              {user.education && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <i className="fas fa-graduation-cap text-[11px] text-blue-600 dark:text-blue-400"></i>
                    <span>{user.education}</span>
                  </span>
                </>
              )}
            </div>

            {equippedBadges.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                {equippedBadges.map((b) => (
                  <Tooltip key={b.id} content={`${b.name} (${b.rarity}): ${b.description}`}>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r ${b.colorClass} text-white text-[11px] font-bold shadow-xs`}
                    >
                      <i className={`${b.icon} text-[10px]`}></i>
                      <span>{b.name}</span>
                    </span>
                  </Tooltip>
                ))}
              </div>
            )}

            {!isCurrentUser && (degreeInfo || affinityInfo || sameClass) && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                {degreeInfo && degreeInfo.degree !== null && (
                  <Tooltip content="Conexão em graus de separação (SixDegrees)">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                      <i className="fas fa-diagram-project text-[10px]"></i>
                      <span>{degreeInfo.label}</span>
                    </span>
                  </Tooltip>
                )}
                {affinityInfo && (
                  <Tooltip content={`Afinidade estimada: ${affinityInfo.reasons.join(' · ')}`}>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                      <i className="fas fa-sparkles text-[10px]"></i>
                      <span>{affinityInfo.score}% afinidade</span>
                    </span>
                  </Tooltip>
                )}
                {sameClass && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                    <i className="fas fa-user-graduate text-[10px]"></i>
                    <span>Mesma Turma</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCurrentUser ? (
              <>
                <button
                  type="button"
                  onClick={onEdit}
                  className="bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-slate-800 dark:hover:bg-blue-700 flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <i className="fas fa-pen text-xs"></i>
                  <span>Editar Perfil</span>
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold px-3.5 py-2.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Icon icon="lucide:link" className="w-3.5 h-3.5 text-brand-500" />
                    <span>Bios e Links</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleFriend}
                  className={`text-sm font-semibold px-4 py-2 rounded-xl flex items-center gap-2 whitespace-nowrap transition-colors ${
                    isFriend
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  <i className={isFriend ? 'fas fa-user-check text-xs' : 'fas fa-user-plus text-xs'}></i>
                  <span>{isFriend ? 'Amigos' : 'Adicionar'}</span>
                </button>
                <button
                  type="button"
                  onClick={onMessage}
                  className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold px-4 py-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <i className="fas fa-comment-dots text-xs"></i>
                  <span>Mensagem</span>
                </button>
                {onToggleFan && (
                  <Tooltip content="Tornar-se fã deste perfil (Orkut)">
                    <button
                      type="button"
                      onClick={onToggleFan}
                      className={`text-xs font-semibold px-3 py-2.5 rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        isFan
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                      }`}
                    >
                      <i className={`${isFan ? 'fas' : 'far'} fa-star text-amber-500`}></i>
                      <span>{isFan ? 'Sou Fã' : 'Virar Fã'}</span>
                    </button>
                  </Tooltip>
                )}
                {onSendLuv && (
                  <Tooltip content="Enviar um Luv diário de carinho (Bebo)">
                    <button
                      type="button"
                      onClick={onSendLuv}
                      disabled={hasSentLuv}
                      className={`text-xs font-semibold px-3 py-2.5 rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        hasSentLuv
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100'
                      }`}
                    >
                      <i className="fas fa-heart"></i>
                      <span>{hasSentLuv ? 'Luv Enviado' : 'Enviar Luv'}</span>
                    </button>
                  </Tooltip>
                )}
              </>
            )}
          </div>
        </div>

        {user.bio && (
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mt-4 max-w-2xl">
            {user.bio}
          </p>
        )}

        {user.extendedBio && (
          <div className="mt-3 p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
              Sobre &amp; Trajetória
            </p>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {user.extendedBio}
            </p>
            {user.contactPhone && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 inline-flex items-center gap-1.5">
                <Icon icon="lucide:phone" className="w-3.5 h-3.5 text-emerald-500" />
                <span>Contato profissional: {user.contactPhone}</span>
              </p>
            )}
          </div>
        )}

        {user.externalLinks && user.externalLinks.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2" aria-label="Links externos do perfil">
            {user.externalLinks.map((lnk) => {
              const safeHref = sanitizeUrl(lnk.url);
              if (!safeHref) return null;
              return (
                <a
                  key={lnk.id}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-950/60 border border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  <Icon icon={LINK_ICONS[lnk.platform] || 'lucide:external-link'} className="w-3.5 h-3.5 text-brand-500" />
                  <span>{lnk.label}</span>
                  <span className="text-[10px] text-slate-400">({lnk.platform})</span>
                </a>
              );
            })}
          </div>
        )}

        {user.profileSong?.title && (
          <div className="mt-3.5 inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setIsPlayingSong((prev) => !prev)}
              aria-pressed={isPlayingSong}
              aria-label={isPlayingSong ? 'Pausar música do perfil' : 'Ouvir música do perfil'}
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                isPlayingSong
                  ? 'bg-blue-600 text-white animate-pulse'
                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <i className={`fas ${isPlayingSong ? 'fa-pause' : 'fa-play ml-0.5'} text-[10px]`}></i>
            </button>
            <div className="min-w-0">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                <i className="fas fa-music text-blue-600 dark:text-blue-400 mr-1.5"></i>
                {user.profileSong.title}
              </span>
              {user.profileSong.artist && (
                <span className="text-slate-500 dark:text-slate-400"> · {user.profileSong.artist}</span>
              )}
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${theme.badgeClass}`}>
              {theme.label}
            </span>
          </div>
        )}

        {/* Competências & Endossos (LinkedIn) */}
        {((user.skills && user.skills.length > 0) || (isCurrentUser && onAddSkill)) && (
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Competências &amp; Recomendações (LinkedIn)
              </p>
              {!isCurrentUser && onEndorseSkill && (
                <span className="text-[11px] text-slate-400">Clique para recomendar</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(user.skills || []).map((skill) => {
                const endorsed = currentUser ? skill.endorsedBy.includes(currentUser.id) : false;
                return (
                  <div
                    key={skill.name}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors ${
                      endorsed
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span>{skill.name}</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-white/80 dark:bg-slate-900 font-mono text-[10px] tabular-nums">
                      {skill.endorsedBy.length}
                    </span>
                    {!isCurrentUser && onEndorseSkill && (
                      <button
                        type="button"
                        onClick={() => onEndorseSkill(skill.name)}
                        aria-label={`Recomendar ${skill.name}`}
                        className="text-blue-600 dark:text-blue-400 hover:underline ml-0.5 text-[11px]"
                      >
                        {endorsed ? '✓' : '+1'}
                      </button>
                    )}
                    {isCurrentUser && onRemoveSkill && (
                      <button
                        type="button"
                        onClick={() => onRemoveSkill(skill.name)}
                        aria-label={`Remover competência ${skill.name}`}
                        className="text-slate-400 hover:text-rose-500 ml-0.5"
                      >
                        <i className="fas fa-xmark text-[10px]"></i>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {isCurrentUser && onAddSkill && (
              <form onSubmit={handleAddSkillSubmit} autoComplete="off" className="flex gap-2 max-w-sm relative">
                <SecurityFields csrfToken={csrfToken} honeypot={skillHoneypot} onHoneypotChange={setSkillHoneypot} />
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={40}
                  value={newSkillDraft}
                  onChange={(e) => setNewSkillDraft(e.target.value)}
                  placeholder="Nova competência (ex: UI Motion)..."
                  className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="submit"
                  disabled={!newSkillDraft.trim()}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold disabled:opacity-40"
                >
                  Adicionar
                </button>
              </form>
            )}
          </div>
        )}

        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-6 sm:gap-8">
          <Stat value={user.friends.length} label="Amigos" />
          <Stat value={user.followers} label="Seguidores" />
          <Stat value={user.following} label="Seguindo" />
          <Stat value={(user.fans || []).length} label="Fãs (Orkut)" />
          <Stat value={user.luvsCount ?? (user.luvsBy || []).length} label="Luvs ♥ (Bebo)" />
        </div>
      </div>
    </div>
  );
};
