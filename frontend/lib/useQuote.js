import { useEffect, useState } from 'react';
import { api } from './api/client';

/** The price of a choice, always worked out by the API. While a new one is on its way the last one stays. */
export function useQuote(body) {
  const key = body && JSON.stringify(body);
  const [answer, setAnswer] = useState({});

  useEffect(() => {
    if (!key) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { quote } = await api('/bookings/quote', { body: JSON.parse(key), signal: abort.signal });
        setAnswer({ key, quote, error: quote.canBook ? null : { code: 'BOOKING_UNAVAILABLE' } });
      } catch (error) {
        if (error.name !== 'AbortError') setAnswer({ key, error });
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [key]);

  if (!key) return { loading: false };
  const current = answer.key === key;
  return { quote: answer.quote, error: current ? answer.error : null, loading: !current };
}
