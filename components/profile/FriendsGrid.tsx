import React, { useState } from 'react';
import type { User } from '../../types';
import { Card } from '../ui/Card';
import { Avatar } from '../ui/Avatar';
import type { View } from '../../navigation';

interface FriendsGridProps {
  friendIds: string[];
  users: User[];
  onNavigate: (view: View) => void;
}

export const FriendsGrid: React.FC<FriendsGridProps> = ({ friendIds, users, onNavigate }) => {
  const [showAll, setShowAll] = useState(false);
  const friends = users.filter((user) => friendIds.includes(user.id));
  const displayed = showAll ? friends : friends.slice(0, 6);

  return (
    <Card>
      <div className="flex justify-between items-baseline mb-1">
        <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">Amigos</h3>
        {friends.length > 6 && (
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
        <div className="grid grid-cols-3 gap-3">
          {displayed.map((friend) => (
            <button
              type="button"
              key={friend.id}
              className="flex flex-col items-center text-center group"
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
                {friend.name.split(' ')[0]}
              </p>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
};
