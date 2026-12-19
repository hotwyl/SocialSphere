import React, { useState } from 'react';
import type { User } from '../../../domain/types';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';
import { Tooltip } from '../../../shared/components/Tooltip';
import { orderFriendsWithTop } from '../../../domain/rules/profile';
import type { View } from '../../../domain/navigation';

interface FriendsGridProps {
  friendIds: string[];
  topFriendIds?: string[];
  canPinTopFriends?: boolean;
  users: User[];
  onToggleTopFriend?: (friendId: string) => void;
  onNavigate: (view: View) => void;
}

export const FriendsGrid: React.FC<FriendsGridProps> = ({
  friendIds,
  topFriendIds = [],
  canPinTopFriends = false,
  users,
  onToggleTopFriend,
  onNavigate,
}) => {
  const [showAll, setShowAll] = useState(false);
  const rawFriends = users.filter((user) => friendIds.includes(user.id));
  const friends = orderFriendsWithTop(rawFriends, topFriendIds);
  const displayed = showAll ? friends : friends.slice(0, 8);

  return (
    <Card>
      <div className="flex justify-between items-baseline mb-1">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">Amigos &amp; Top 8</h3>
          {topFriendIds.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
              ★ {topFriendIds.length} Top
            </span>
          )}
        </div>
        {friends.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-blue-600 dark:text-blue-400 hover:underline text-xs font-semibold"
          >
            {showAll ? 'Mostrar menos' : 'Ver todos'}
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mb-4">
        {friends.length} {friends.length === 1 ? 'amigo' : 'amigos'}
      </p>

      {friends.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum amigo conectado ainda.</p>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {displayed.map((friend) => {
            const isTop = topFriendIds.includes(friend.id);
            return (
              <div key={friend.id} className="relative flex flex-col items-center text-center group">
                {canPinTopFriends && onToggleTopFriend && (
                  <Tooltip content={isTop ? 'Remover do Top 8' : 'Fixar no Top 8'}>
                    <button
                      type="button"
                      onClick={() => onToggleTopFriend(friend.id)}
                      aria-label={isTop ? `Remover ${friend.name} do Top 8` : `Fixar ${friend.name} no Top 8`}
                      className={`absolute -top-1 right-0 z-10 w-5 h-5 rounded-full text-[10px] flex items-center justify-center shadow transition-colors ${
                        isTop
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-500 opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <i className="fas fa-star"></i>
                    </button>
                  </Tooltip>
                )}
                <button
                  type="button"
                  className="flex flex-col items-center w-full"
                  onClick={() => onNavigate({ type: 'profile', userId: friend.id })}
                >
                  <Avatar
                    src={friend.avatar}
                    alt={friend.name}
                    size="md"
                    status={friend.status}
                    bgClass={friend.avatarBg}
                  />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate w-full mt-1.5">
                    {isTop && <span className="text-amber-500 mr-0.5">★</span>}
                    {friend.name.split(' ')[0]}
                  </p>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};
