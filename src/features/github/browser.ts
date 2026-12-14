/**
 * Leaving the app for GitHub's "Authorize" page. Kept in its own object so tests
 * can replace it (jsdom can't really go to another website).
 */
export const browser = {
  goTo(url: string) {
    window.location.assign(url)
  },
}
