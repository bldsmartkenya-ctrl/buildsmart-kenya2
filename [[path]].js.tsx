export async function onRequest(context) {
  const url = new URL(context.request.url);
  const targetUrl = `https://firebaseapp.com${url.pathname}${url.search}`;

  const response = await fetch(targetUrl, {
    method: context.request.method,
    headers: context.request.headers,
    body: context.request.body,
    redirect: 'manual',
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}
