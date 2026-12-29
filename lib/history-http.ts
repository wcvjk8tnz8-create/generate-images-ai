export const privateHeaders = { 'Cache-Control':'private, no-store, max-age=0', 'Vary':'Cookie', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' };
export function albumJSON(data: unknown, status = 200) {
  return Response.json(data, {status, headers:privateHeaders});
}
