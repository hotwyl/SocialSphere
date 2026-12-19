import { expect, test } from '@playwright/test';

test('Fluxo E2E SocialSphere Stack 2 (React Router 7 + Analytics + Empregos & Freelances)', async ({ page }) => {
  await page.goto('/');

  const termsCheckbox = page.locator('#acesso input[type="checkbox"]');
  if (await termsCheckbox.count()) {
    await termsCheckbox.check();
    await page.locator('button:has-text("Entrar na Comunidade")').click();
  }

  // Navega via React Router 7 para Analytics
  await page.locator('aside button:has-text("Analytics & Em Alta")').first().click();
  await expect(page).toHaveURL(/\/analytics/);
  await expect(page.locator('h1:has-text("Analytics & Em Alta")')).toBeVisible();

  // Navega para Empregos & Freelances e valida Tabela Comparativa
  await page.locator('aside button:has-text("Empregos & Freelances")').first().click();
  await expect(page).toHaveURL(/\/empregos/);
  await expect(page.locator('h1:has-text("Empregos & Freelances")')).toBeVisible();

  await page.locator('button:has-text("Tabela Comparativa")').click();
  await expect(page.locator('table')).toBeVisible();

  // Navega para Arena de Jogos e valida catálogo, desafios online e ranking
  await page.locator('aside button:has-text("Jogos & Desafios")').first().click();
  await expect(page).toHaveURL(/\/jogos/);
  await expect(page.locator('h1:has-text("Jogos, Ranking & Desafios Online")')).toBeVisible();
  await page.locator('button:has-text("Ranking & Pódio")').click();
  await expect(page.locator('h2:has-text("Pódio Geral da Comunidade")')).toBeVisible();
});
