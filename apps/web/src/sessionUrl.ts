/**
 * Whether auth-js may take a session from the address. Only the password reset page does: anywhere
 * else, a crafted link would swap the signed-in account for the account of whoever sent it.
 */
export const acceptsUrlSession = (url: URL, params: { [name: string]: string }) =>
  url.pathname === "/reset-password" && Boolean(params.access_token || params.error);
