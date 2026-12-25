import { lineText } from '@/lib/booking';
import { formatPrice } from '@/lib/format';
import s from './PriceLines.module.css';

/** What makes up the total, line by line. */
export default function PriceLines({ quote, words, lang }) {
  return (
    <dl className={s.lines}>
      {quote.lines.map((line, i) => (
        <div key={i}>
          <dt>{lineText(line, words, lang, formatPrice(line.unitPrice, lang))}</dt>
          <dd>{formatPrice(line.amount, lang)}</dd>
        </div>
      ))}
      <div className={s.total}>
        <dt>{words.total}</dt>
        <dd>{formatPrice(quote.total, lang)}</dd>
      </div>
      {Number(quote.deposit) > 0 && (
        <div>
          <dt>{words.deposit}</dt>
          <dd>{formatPrice(quote.deposit, lang)}</dd>
        </div>
      )}
    </dl>
  );
}
