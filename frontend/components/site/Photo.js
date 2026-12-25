/** A photo from the backend, which has already made the small sizes. */
export default function Photo({ media, sizes, ...rest }) {
  const files = [...new Map(Object.entries(media.variants).map(([width, src]) => [src, width]))];
  const srcSet = files.length > 1 ? files.map(([src, width]) => `${src} ${width}w`).join(', ') : undefined;
  // eslint-disable-next-line @next/next/no-img-element -- the sizes are ready; Next would only make them again
  return <img src={media.src} srcSet={srcSet} sizes={srcSet && sizes} alt={media.alt} width={media.width} height={media.height} loading="lazy" decoding="async" {...rest} />;
}
