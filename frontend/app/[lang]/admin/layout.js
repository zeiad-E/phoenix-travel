// The dashboard is never in a search engine, and its address never goes to other sites.
export const metadata = { robots: { index: false, follow: false }, referrer: 'same-origin' };

export default function AdminLayout({ children }) {
  return children;
}
