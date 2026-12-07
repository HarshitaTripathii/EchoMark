const BOOKMARKS_PATTERN = /^\/i\/(bookmarks(\/|$)|history\/?$)/;

export function onBookmarksPage(): boolean {
  return BOOKMARKS_PATTERN.test(location.pathname);
}
