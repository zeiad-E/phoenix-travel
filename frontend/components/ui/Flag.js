import 'server-only';
import * as flags from 'country-flag-icons/string/3x2';

/** A drawn flag: Windows has no flags among its emoji. Server only, so the browser never loads all of them. */
export default function Flag({ code, name }) {
  if (!flags[code]) return null;
  // eslint-disable-next-line @next/next/no-img-element -- a few lines of SVG
  return <img src={`data:image/svg+xml,${encodeURIComponent(flags[code])}`} alt={name} title={name} width="24" height="16" />;
}
