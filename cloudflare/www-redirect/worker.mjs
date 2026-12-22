// www.ustr.uz only forwards to ustr.uz: the sign-in server accepts the bare
// domain, so nothing can be signed into on www. Runs as its own small Worker;
// its route is more specific than the site's *.ustr.uz/* and takes precedence.
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.protocol = 'https:';
    url.hostname = 'ustr.uz';
    url.port = '';
    return Response.redirect(url.href, 301);
  },
};
