import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_FOUNDER_SLOTS, claimFounderBadge } from '../src/domain/rules/socialFeatures.ts';
import { getListingType, placeAuctionBid } from '../src/domain/rules/marketplace.ts';
import type { MarketplaceItem, User } from '../src/domain/types.ts';

test('Criador Fundador: garante selo vitalício, decrementa de 100 para 99 e evita duplicidade', () => {
  const users = [{ id: 'u1', name: 'Alice' } as User, { id: 'u2', name: 'Beto' } as User];
  const first = claimFounderBadge(users, 'u1', INITIAL_FOUNDER_SLOTS);
  assert.equal(first.claimedNow, true);
  assert.equal(first.slotsRemaining, 99);
  assert.equal(first.users[0].isFounder, true);

  const duplicate = claimFounderBadge(first.users, 'u1', first.slotsRemaining);
  assert.equal(duplicate.claimedNow, false);
  assert.equal(duplicate.slotsRemaining, 99);
});

test('Marketplace: identifica modalidade padrão e registra lances apenas em leilões', () => {
  const items: MarketplaceItem[] = [
    {
      id: 'i1',
      title: 'Item venda',
      price: 100,
      category: 'Outros',
      condition: 'Novo',
      location: 'SP',
      description: 'Desc',
      sellerId: 'u2',
      timestamp: 'Hoje',
      savedBy: [],
    },
    {
      id: 'i2',
      title: 'Câmera leilão',
      price: 200,
      listingType: 'leilao',
      currentBid: 220,
      bidCount: 1,
      category: 'Fotografia',
      condition: 'Seminovo',
      location: 'SC',
      description: 'Leilão',
      sellerId: 'u2',
      timestamp: 'Hoje',
      savedBy: [],
    },
  ];

  assert.equal(getListingType(items[0]), 'venda');
  assert.equal(getListingType(items[1]), 'leilao');

  const afterBid = placeAuctionBid(items, 'i2', 'u1', 20);
  assert.equal(afterBid[1].currentBid, 240);
  assert.equal(afterBid[1].bidCount, 2);
  assert.equal(afterBid[1].highestBidderId, 'u1');

  // Não altera item que não é leilão
  const ignored = placeAuctionBid(afterBid, 'i1', 'u1', 20);
  assert.equal(ignored[0].currentBid, undefined);
});

test('Estresse Marketplace: 10 mil lances consecutivos abaixo de 200ms', () => {
  let items: MarketplaceItem[] = [
    {
      id: 'i2',
      title: 'Leilão',
      price: 100,
      listingType: 'leilao',
      category: 'Outros',
      condition: 'Novo',
      location: 'BR',
      description: 'x',
      sellerId: 'u2',
      timestamp: 'Hoje',
      savedBy: [],
    },
  ];
  const start = performance.now();
  for (let i = 0; i < 10000; i++) {
    items = placeAuctionBid(items, 'i2', `u-${i % 10}`, 20);
  }
  const elapsed = performance.now() - start;
  assert.equal(items[0].bidCount, 10000);
  assert.equal(items[0].currentBid, 200100);
  assert.ok(elapsed < 200, `Demorou ${elapsed.toFixed(1)}ms`);
});
