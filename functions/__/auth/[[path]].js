export async function onRequest(context) {
  const url = new URL(context.request.url);
  const targetUrl = `https://woven-benefit-307208.firebaseapp.com${url.pathname}${url.search}`;

  const headers = new Headers(context.request.headers);
  headers.delete('host');
  headers.set('x-forwarded-host', url.host);

  const response = await fetch(targetUrl, {
    method: context.request.method,
    headers,
    body:
      context.request.method === 'GET' || context.request.method === 'HEAD'
        ? undefined
        : context.request.body,
    redirect: 'manual',
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}
