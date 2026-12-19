import React from 'react';
import type { MarketplaceItem, User } from '../../../domain/types';
import type { View } from '../../../domain/navigation';
import { Card } from '../../../shared/components/Card';
import { getListingType, LISTING_TYPE_META } from '../../../domain/rules/marketplace';

interface UserListingsSectionProps {
  items: MarketplaceItem[];
  profileOwner: User;
  currentUser: User;
  onContactSeller: (sellerId: string, itemTitle: string) => void;
  onPlaceBid?: (itemId: string) => void;
  onDeleteItem?: (itemId: string) => void;
  onNavigate: (view: View) => void;
}

export const UserListingsSection: React.FC<UserListingsSectionProps> = ({
  items,
  profileOwner,
  currentUser,
  onContactSeller,
  onPlaceBid,
  onDeleteItem,
  onNavigate,
}) => {
  const isOwnProfile = profileOwner.id === currentUser.id;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <i className="fas fa-store text-blue-600 dark:text-blue-400"></i>
            <span>{isOwnProfile ? 'Seus Anúncios' : `Anúncios de ${profileOwner.name.split(' ')[0]}`}</span>
            <span className="text-xs font-mono tabular-nums text-slate-400">{items.length}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Itens publicados para venda, doação, troca ou leilão.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate({ type: 'marketplace' })}
          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
        >
          Abrir Marketplace <i className="fas fa-arrow-right ml-1"></i>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
          Nenhum anúncio ativo publicado por este perfil.
        </p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {items.map((item) => {
            const type = getListingType(item);
            const meta = LISTING_TYPE_META[type];
            const bidVal = item.currentBid ?? item.price;

            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                      <i className={`${meta.icon} mr-1`}></i>
                      {meta.label}
                    </span>
                    <span className="text-[11px] text-slate-400">{item.timestamp}</span>
                  </div>

                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </p>

                  {type === 'doacao' ? (
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      Gratuito · Doação
                    </p>
                  ) : type === 'troca' ? (
                    <p className="text-xs font-semibold text-purple-600 dark:text-purple-400">
                      Troca por: {item.tradeWish || 'A combinar'}
                    </p>
                  ) : type === 'leilao' ? (
                    <p className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
                      Lance atual: R$ {bidVal.toLocaleString('pt-BR')} ({item.bidCount || 0} lances)
                    </p>
                  ) : (
                    <p className="text-sm font-mono font-bold text-slate-900 dark:text-slate-100">
                      R$ {item.price.toLocaleString('pt-BR')}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                  {isOwnProfile ? (
                    <>
                      <span className="text-[11px] text-slate-400">{item.condition}</span>
                      {onDeleteItem && (
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          Encerrar Anúncio
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 w-full">
                      {type === 'leilao' && onPlaceBid && (
                        <button
                          type="button"
                          onClick={() => onPlaceBid(item.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold"
                        >
                          +R$ 20
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onContactSeller(profileOwner.id, item.title)}
                        className="flex-1 btn-brand py-1.5 px-3 text-[11px]"
                      >
                        <i className="fas fa-comment-dots mr-1"></i>Negociar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};
