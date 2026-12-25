/** Stands in for the photo of a service that has none yet: the coast road, with a car and a bus. */
export default function RoadPainting() {
  return (
    <svg viewBox="0 0 640 486" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="640" height="486" fill="#f28c1e" />
      <circle cx="455" cy="150" r="70" fill="#ffc20e" />
      <path d="M0 214c70-34 128-20 196-6s120-32 210-22 150 34 234 8v292H0Z" fill="#e06f24" />
      <path d="M0 250h640v78H0Z" fill="#2bb5c8" />
      <path d="M0 272c40-10 70 8 110 0s70 8 110 0 70 8 110 0 70 8 110 0 70 8 110 0 60 6 90 0" fill="none" stroke="#eef7f8" strokeWidth="4" opacity=".7" />
      <path d="M0 318c160 14 440-10 640 6v162H0Z" fill="#f5e0b4" />
      <path d="M0 356h640v88H0Z" fill="#2b2f4c" />
      <path d="M18 400h70m46 0h70m46 0h70m46 0h70m46 0h70m46 0h70" stroke="#ffc20e" strokeWidth="6" />
      <g fill="#fff">
        <path d="M70 262q0-18 18-18h196q26 0 32 26l12 52v58H70Z" />
        <path d="M70 326h258v14H70Z" fill="#a3123a" />
        <path d="M88 262h40v40H88Zm50 0h40v40h-40Zm50 0h40v40h-40Zm50 0h42q8 0 10 9l9 31h-61Z" fill="#0d1b2a" />
      </g>
      <g>
        <path d="M396 380v-26q0-14 16-16l28-4 30-32q8-8 20-8h50q14 0 22 12l18 28 14 4q12 4 12 18v24Z" fill="#a3123a" />
        <path d="M460 332l22-24q4-4 10-4h20v28Zm62 0v-28h20q8 0 12 7l12 21Z" fill="#0d1b2a" />
      </g>
      {[122, 276, 444, 562].map((x) => (
        <g key={x}>
          <circle cx={x} cy="380" r="24" fill="#12142a" />
          <circle cx={x} cy="380" r="10" fill="#cfd6da" />
        </g>
      ))}
    </svg>
  );
}
