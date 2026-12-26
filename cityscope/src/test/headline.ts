/** The comparison's sentence as it reads, menu and all. */
export function headline(): string | undefined {
  // MUI keeps an invisible character in a menu's outline.
  return document.querySelector('[data-headline]')?.textContent?.replaceAll('\u200b', '');
}
