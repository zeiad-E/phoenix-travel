export const healthView = ({ ok, db }) => ({ status: ok ? 'ok' : 'error', db });
