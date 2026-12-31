// Files in public/ are written as '/images/x.webp'. This adds the folder the site is served from (for example /portfolio/).
export const asset = (path) => (path && path.startsWith('/') && !path.startsWith('//') ? import.meta.env.BASE_URL + path.slice(1) : path);
