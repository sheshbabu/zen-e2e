import { test, expect } from '@playwright/test';
import { unique, createNote, updateNote } from '../helpers/api.js';
import { openNote, noteLink, unavailableOfflineNoteLink } from '../helpers/ui.js';

// Offline reading is the service worker's job, so this spec turns it back on.
test.use({ serviceWorkers: 'allow' });

async function waitForServiceWorker(page) {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

// The worker stores responses in the background, so going offline straight after a fetch could beat the write.
async function waitForCachedNote(page, id) {
  const url = `/api/v1/notes/${id}/`;
  await expect.poll(() => page.evaluate(async url => (await caches.match(url)) !== undefined, url)).toBe(true);
}

test.describe('Offline', () => {
  test('a note opened online is readable offline', async ({ page, context, request }) => {
    const note = await createNote(request, { title: unique('Offline'), content: 'cached content' });
    await waitForServiceWorker(page);
    await openNote(page, note.id);
    await waitForCachedNote(page, note.id);

    // If going offline missed the worker's own fetches, the reload would show this newer content instead of the cached copy.
    await updateNote(request, note.id, { title: note.title, content: 'newer content' });
    await context.setOffline(true);
    await page.reload();

    await expect(page.getByText('offline readonly view')).toBeVisible();
    await expect(page.getByText('cached content')).toBeVisible();
    await expect(page.getByText('newer content')).toHaveCount(0);
    await expect(page.getByText(note.title)).not.toHaveCount(0);
  });

  test('a note never opened online does not load offline', async ({ page, context, request }) => {
    const note = await createNote(request, { title: unique('Never opened'), content: 'uncached content' });
    await waitForServiceWorker(page);
    await context.setOffline(true);
    await page.goto(`/notes/${note.id}`);

    await expect(page.getByText('offline readonly view')).toBeVisible();
    await expect(page.getByText('uncached content')).toHaveCount(0);
  });

  test('the list dims notes that were not opened online', async ({ page, context, request }) => {
    const opened = await createNote(request, { title: unique('Opened'), content: 'opened content' });
    const unopened = await createNote(request, { title: unique('Unopened'), content: 'unopened content' });
    await waitForServiceWorker(page);
    await openNote(page, opened.id);
    await waitForCachedNote(page, opened.id);

    await context.setOffline(true);
    await page.reload();

    await expect(unavailableOfflineNoteLink(page, unopened.title)).toBeVisible();
    await expect(noteLink(page, opened.title)).toBeVisible();
    await expect(unavailableOfflineNoteLink(page, opened.title)).toHaveCount(0);
  });

  test('the list dims nothing while online', async ({ page, request }) => {
    const unopened = await createNote(request, { title: unique('Online'), content: 'online content' });
    await waitForServiceWorker(page);
    await page.reload();

    await expect(noteLink(page, unopened.title)).toBeVisible();
    await expect(unavailableOfflineNoteLink(page, unopened.title)).toHaveCount(0);
  });
});
