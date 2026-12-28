// A crawler reads the method pages one by one from thousands of home connections, each visit in a
// full browser that then loads every script and data file. Its visits share one browser string and
// one language, carry no cookie and open the page directly. They get a short page with a link; a
// visit that follows the link comes from this site and passes.

const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'
const LANGUAGE = 'en-US,en;q=0.9'

/** @param {Request} request @param {URL} url */
export function isCrawlerVisit(request, url) {
  const { headers } = request
  return url.pathname.startsWith('/m/')
    && headers.get('user-agent') === BROWSER
    && headers.get('accept-language') === LANGUAGE
    && headers.get('sec-fetch-site') === 'none'
    && headers.get('sec-fetch-dest') === 'document'
    && !headers.has('cookie')
}

// The empty `href` is the page's own address, query included.
const PAGE = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="robots" content="noindex">
  <link rel="icon" href="data:,">
  <title>Han Input</title>
  <style>body { font: 1.125rem/1.6 system-ui, sans-serif; margin: 20vh auto 0; max-width: 24rem; padding: 0 1rem }</style>
</head>
<body>
  <h1>Han Input</h1>
  <p><a href="">Continue to the page</a></p>
</body>
</html>
`

/** @param {Request} request */
export const continuePage = request => new Response(request.method === 'HEAD' ? null : PAGE, {
  status: 403,
  headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
})
