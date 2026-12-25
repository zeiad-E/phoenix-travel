'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowIcon, FactIcon } from '@/components/site/icons';
import { Choice } from '@/components/ui/Field';
import { fill, formatPrice, whatsappLink } from '@/lib/format';
import VehicleDrawing from './VehicleDrawing';
import s from './RouteFinder.module.css';

/** Where to first, then every vehicle with its price for that road. Vehicles that do not go there are left out. */
export default function RouteFinder({ vehicles, lang, words, phone }) {
  const roads = [...new Map(vehicles.flatMap((v) => v.routes).map((r) => [`${r.from}|${r.to}`, r])).entries()];
  const [road, setRoad] = useState(roads[0]?.[0]);
  const [wantsReturn, setWantsReturn] = useState(false);

  const offers = vehicles.flatMap((vehicle) => vehicle.routes.filter((r) => `${r.from}|${r.to}` === road).map((route) => ({ vehicle, route })));
  const canReturn = offers.some(({ route }) => route.roundTripPrice);
  const back = canReturn && wantsReturn;

  return (
    <>
      <fieldset className={s.roads}>
        <legend>{words.where}</legend>
        {roads.map(([key, { from, to }]) => (
          <label key={key}>
            <input type="radio" name="road" checked={road === key} onChange={() => setRoad(key)} />
            <span>{from}<ArrowIcon />{to}</span>
          </label>
        ))}
      </fieldset>
      {canReturn && (
        <Choice
          legend={words.trip}
          name="trip"
          value={back ? 'round' : 'one'}
          onChange={(value) => setWantsReturn(value === 'round')}
          options={[{ value: 'one', label: words.oneWay }, { value: 'round', label: words.roundTrip }]}
        />
      )}

      <ul className={s.offers} aria-live="polite">
        {offers.filter(({ route }) => !back || route.roundTripPrice).map(({ vehicle, route }) => (
          <li key={vehicle.slug}>
            <div className={s.drawing}><VehicleDrawing seats={vehicle.seats} taxi={vehicle.slug.includes('taxi')} /></div>
            <h2><Link href={`${vehicle.href}?route=${route.id}${back ? '&round=1' : ''}`}>{vehicle.name}</Link></h2>
            <p className={s.facts}>
              <span><FactIcon name="guests" />{fill(words.seats, { n: vehicle.seats })}</span>
              {vehicle.luggage > 0 && <span><FactIcon name="luggage" />{fill(words.luggage, { n: vehicle.luggage })}</span>}
            </p>
            <p className={s.price}>
              <b>{formatPrice(back ? route.roundTripPrice : route.price, lang)}</b>
              <span aria-hidden="true">{words.book}</span>
            </p>
          </li>
        ))}
      </ul>
      <p className={s.note}>{words.perVehicle}</p>

      {phone && (
        <div className={s.other}>
          <h2>{words.other}</h2>
          <p>{words.otherText}</p>
          <a className="button" data-kind="whatsapp" href={whatsappLink(phone, words.otherMessage)} target="_blank" rel="noreferrer">{words.otherAsk}</a>
        </div>
      )}
    </>
  );
}
