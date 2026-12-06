import { test, expect } from '@playwright/test';
import { unique, createNote, findTagId } from '../helpers/api.js';
import { gotoPage, openNote, openSearch, openTagSettings, noteLink, modalButton, waitForRender } from '../helpers/ui.js';

test.describe('Modals', () => {
  test('Escape closes only the top modal', async ({ page, request }) => {
    const tag = unique('stacked');
    await createNote(request, { title: unique('Stacked modals'), tags: [tag] });
    await gotoPage(page, '/notes/');

    await openTagSettings(page, tag);
    await modalButton(page, 'Delete').click();
    await expect(page.getByText('Delete Tag', { exact: true })).toBeVisible();
    // A modal listens for Escape from an effect, which runs a frame after it shows.
    await waitForRender(page);

    await page.keyboard.press('Escape');
    await expect(page.getByText('Delete Tag', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Manage Tag', { exact: true })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByText('Manage Tag', { exact: true })).toHaveCount(0);
    expect(await findTagId(request, tag)).not.toBeNull();
  });

  test('going back closes an open modal', async ({ page, request }) => {
    const earlier = await createNote(request, { title: unique('Earlier note') });
    const later = await createNote(request, { title: unique('Later note') });
    await openNote(page, earlier.id);
    await noteLink(page, later.title).click();
    await expect(page).toHaveURL(new RegExp(`/notes/${later.id}$`));

    const input = await openSearch(page);
    await expect(input).toBeVisible();
    await page.goBack();

    await expect(page).toHaveURL(new RegExp(`/notes/${earlier.id}$`));
    await expect(input).toHaveCount(0);
  });
});
