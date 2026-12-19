import React from 'react';
import type { User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { Avatar } from '../../../shared/components/Avatar';

interface VisitorsSectionProps {
  users: User[];
  onNavigate: (view: View) => void;
}

export const VisitorsSection: React.FC<VisitorsSectionProps> = ({ users, onNavigate }) => {
  return (
    <Card>
      <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 mb-1">
        Visitantes Recentes
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        Quem passou por este perfil recentemente.
      </p>
      {users.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma visita recente registrada.</p>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {users.map((user) => (
            <button
              type="button"
              key={user.id}
              onClick={() => onNavigate({ type: 'profile', userId: user.id })}
              className="flex flex-col items-center text-center group"
            >
              <Avatar src={user.avatar} alt={user.name} size="md" bgClass={user.avatarBg} />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate w-full mt-1.5">
                {user.name.split(' ')[0]}
              </p>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
};
