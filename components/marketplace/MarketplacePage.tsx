import React, { useState } from 'react';
import type { MarketplaceItem, User } from '../../types';
import type { View } from '../../navigation';
import { CURATED_GALLERY } from '../../constants';
import { Card } from '../ui/Card';
import { Avatar } from '../ui/Avatar';
import { PageGuide } from '../ui/PageGuide';
import { SecurityFields } from '../ui/SecurityFields';
import { getCsrfToken, sanitizeText, validateSecureForm } from '../../utils/security';
import { useDebounce, useGuardedSubmit } from '../../utils/requestGuard';

interface MarketplacePageProps {
  items: MarketplaceItem[];
  users: User[];
  currentUser: User;
  onAddItem: (item: Omit<MarketplaceItem, 'id' | 'sellerId' | 'timestamp' | 'savedBy'>) => void;
  onToggleSave: (itemId: string) => void;
  onContactSeller: (sellerId: string, itemTitle: string) => void;
  onNavigate: (view: View) => void;
  onSecurityAlert?: (message: string) => void;
}

const CATEGORIES: MarketplaceItem['category'][] = [
  'Fotografia',
  'Eletrônicos',
  'Livros',
  'Música',
  'Design',
  'Outros',
];

export const MarketplacePage: React.FC<MarketplacePageProps> = ({
  items,
  users,
  currentUser,
  onAddItem,
  onToggleSave,
  onContactSeller,
  onNavigate,
  onSecurityAlert,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<MarketplaceItem['category']>('Fotografia');
  const [condition, setCondition] = useState<MarketplaceItem['condition']>('Seminovo');
  const [location, setLocation] = useState(currentUser.location || 'Brasil');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string>(CURATED_GALLERY[3].url);
  const [honeypot, setHoneypot] = useState('');

  const csrfToken = getCsrfToken();
  const guardedSubmit = useGuardedSubmit(600);

  const filteredItems = items.filter((item) => {
    if (selectedCategory === 'Salvos' && !item.savedBy.includes(currentUser.id)) return false;
    if (selectedCategory !== 'Todos' && selectedCategory !== 'Salvos' && item.category !== selectedCategory) {
      return false;
    }
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    if (!title.trim() || !description.trim() || Number.isNaN(numericPrice) || numericPrice <= 0) {
      onSecurityAlert?.('Informe um título, descrição e preço válido maior que zero.');
      return;
    }

    const check = validateSecureForm({
      values: [title, description, location],
      csrfToken,
      honeypotValue: honeypot,
    });
    if (!check.valid) {
      onSecurityAlert?.(check.reason || 'Anúncio bloqueado por segurança.');
      return;
    }

    const cleanTitle = sanitizeText(title);
    const cleanDescription = sanitizeText(description);
    const cleanLocation = sanitizeText(location) || currentUser.location;
    if (!cleanTitle || !cleanDescription) return;

    guardedSubmit(
      'create_marketplace_item',
      `${cleanTitle}|${numericPrice}`,
      () => {
        onAddItem({
          title: cleanTitle,
          price: numericPrice,
          category,
          condition,
          location: cleanLocation,
          description: cleanDescription,
          image,
        });
        setTitle('');
        setPrice('');
        setDescription('');
        setHoneypot('');
        setShowCreateModal(false);
      },
      () => onSecurityAlert?.('Este anúncio já foi enviado recentemente.')
    );
  };

  const selectedSeller = selectedItem ? users.find((u) => u.id === selectedItem.sellerId) : null;

  return (
    <div className="space-y-5">
      <PageGuide
        title="Dicas para anunciar e negociar no Marketplace"
        description="Compre, venda ou salve itens anunciados por membros da comunidade com contato direto pelo chat."
        example="Clique em 'Anunciar Item', informe preço justo e cidade, ou salve anúncios no ícone de marcador."
        tips={[
          'Use o filtro "Salvos" para rever rapidamente os itens que você marcou.',
          'Ao clicar em "Enviar Mensagem" nos detalhes, uma conversa já é iniciada com o vendedor.',
          'Todos os campos são verificados contra conteúdo malicioso e envios duplicados.',
        ]}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">Marketplace</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Classificados entre membros verificados da comunidade SocialSphere.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="bg-blue-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-blue-700 whitespace-nowrap shrink-0 transition-colors"
          >
            <i className="fas fa-plus mr-2"></i>Anunciar Item
          </button>
        </div>

        <div className="mt-4 flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2">
          <i className="fas fa-search text-slate-400 text-xs"></i>
          <input
            type="text"
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar câmeras, livros, equipamentos, cidade..."
            className="bg-transparent ml-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none w-full"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 mt-4">
          {['Todos', 'Salvos', ...CATEGORIES].map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </Card>

      {filteredItems.length === 0 ? (
        <Card className="text-center py-12">
          <i className="fas fa-store text-3xl text-slate-300 dark:text-slate-600 mb-3"></i>
          <p className="font-semibold text-slate-700 dark:text-slate-200">Nenhum anúncio encontrado.</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Experimente mudar a categoria ou publique o primeiro item.</p>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const seller = users.find((u) => u.id === item.sellerId);
            const isSaved = item.savedBy.includes(currentUser.id);
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden relative group"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                </button>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-lg font-display font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        R$ {item.price.toLocaleString('pt-BR')}
                      </p>
                      <button
                        type="button"
                        onClick={() => onToggleSave(item.id)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          isSaved
                            ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60'
                            : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        aria-label={isSaved ? 'Remover dos salvos' : 'Salvar item'}
                      >
                        <i className={isSaved ? 'fas fa-bookmark' : 'far fa-bookmark'}></i>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 text-left line-clamp-2 mt-1"
                    >
                      {item.title}
                    </button>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5">
                      {item.condition} · {item.category} · {item.location}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    {seller && (
                      <button
                        type="button"
                        onClick={() => onNavigate({ type: 'profile', userId: seller.id })}
                        className="flex items-center gap-2 min-w-0 text-left"
                      >
                        <Avatar src={seller.avatar} alt={seller.name} size="xs" bgClass={seller.avatarBg} />
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline truncate">
                          {seller.name.split(' ')[0]}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                    >
                      Ver detalhes
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedItem.image && (
              <div className="h-56 relative bg-slate-900">
                <img
                  src={selectedItem.image}
                  alt={selectedItem.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center"
                  aria-label="Fechar"
                >
                  <i className="fas fa-times text-sm"></i>
                </button>
              </div>
            )}
            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  {selectedItem.category} · {selectedItem.condition} · {selectedItem.location}
                </p>
                <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100 mt-1">{selectedItem.title}</h2>
                <p className="text-2xl font-display font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-2">
                  R$ {selectedItem.price.toLocaleString('pt-BR')}
                </p>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{selectedItem.description}</p>

              {selectedSeller && (
                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedItem(null);
                      onNavigate({ type: 'profile', userId: selectedSeller.id });
                    }}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <Avatar src={selectedSeller.avatar} alt={selectedSeller.name} size="sm" bgClass={selectedSeller.avatarBg} />
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:underline">{selectedSeller.name}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">Publicado {selectedItem.timestamp}</p>
                    </div>
                  </button>

                  {selectedSeller.id !== currentUser.id && (
                    <button
                      type="button"
                      onClick={() => {
                        onContactSeller(selectedSeller.id, selectedItem.title);
                        setSelectedItem(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                    >
                      <i className="fas fa-comment-dots mr-1.5"></i>Enviar Mensagem
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Listing Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowCreateModal(false)}
        >
          <Card className="w-full max-w-md max-h-[90vh] overflow-y-auto animate-fade-in">
            <div onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">Novo Anúncio</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  aria-label="Fechar"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
              <form onSubmit={handleCreateSubmit} autoComplete="off" className="space-y-4 relative">
                <SecurityFields csrfToken={csrfToken} honeypot={honeypot} onHoneypotChange={setHoneypot} />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Título do item</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex: Lente 50mm f/1.8 seminova"
                    maxLength={100}
                    className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Preço (R$)</label>
                    <input
                      type="number"
                      autoComplete="off"
                      min="1"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="450"
                      className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Condição</label>
                    <select
                      autoComplete="off"
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as MarketplaceItem['condition'])}
                      className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Novo">Novo</option>
                      <option value="Seminovo">Seminovo</option>
                      <option value="Usado">Usado</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Categoria</label>
                    <select
                      autoComplete="off"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as MarketplaceItem['category'])}
                      className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Cidade</label>
                    <input
                      type="text"
                      autoComplete="off"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      maxLength={80}
                      className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Descrição</label>
                  <textarea
                    autoComplete="off"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    maxLength={500}
                    placeholder="Descreva estado de conservação, acessórios inclusos..."
                    className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Foto</label>
                  <div className="grid grid-cols-3 gap-2">
                    {CURATED_GALLERY.slice(0, 6).map((g) => (
                      <button
                        type="button"
                        key={g.url}
                        onClick={() => setImage(g.url)}
                        className={`h-14 rounded-lg overflow-hidden border-2 ${
                          image === g.url ? 'border-blue-600' : 'border-transparent'
                        }`}
                      >
                        <img src={g.url} alt={g.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={!title.trim() || !description.trim() || !price}
                    className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-40"
                  >
                    Publicar Anúncio
                  </button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
