import React from 'react';

// Realistic weapon silhouette silhouettes matching real-life firearms
const SHAPES = {
  // P92 Beretta: Open slide, stepped grip, round trigger guard
  p92: (
    <>
      <path d="M 12 18 L 44 18 L 44 23 L 38 23 L 38 25 L 24 25 L 24 22 L 12 22 Z" />
      <path d="M 44 19 L 52 19 L 52 22 L 44 22 Z" />
      <path d="M 14 22 L 22 22 L 20 38 L 12 37 Z" />
      <path d="M 22 25 Q 28 25 28 29 Q 28 32 23 32 L 21 32 Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="23" y="27" width="2" height="4" rx="0.5" />
    </>
  ),
  // Desert Eagle: Thick polygonal massive slide, beaver tail, heavy grip
  deagle: (
    <>
      <path d="M 10 16 L 48 16 L 54 18 L 54 24 L 46 25 L 22 25 L 20 22 L 10 22 Z" />
      <path d="M 48 15 L 54 15 L 54 17 L 48 17 Z" />
      <path d="M 10 22 Q 13 22 14 26 L 11 39 L 22 39 L 24 25 Z" />
      <path d="M 23 25 Q 29 25 29 30 Q 29 33 24 33" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="24" y="28" width="2" height="4" />
    </>
  ),
  // Micro Uzi: Rectangular box receiver, magazine in grip, top charging handle, barrel nut
  uzi: (
    <>
      <rect x="12" y="15" width="34" height="10" rx="1.5" />
      <rect x="22" y="11" width="5" height="4" rx="1" />
      <rect x="46" y="18" width="10" height="4" rx="1" />
      <rect x="44" y="17" width="3" height="6" rx="0.5" />
      <path d="M 22 25 L 30 25 L 28 38 L 22 38 Z" />
      <path d="M 24 38 L 28 38 L 27 43 L 23 43 Z" />
      <path d="M 4 19 L 12 19 L 12 21 L 6 21 L 5 26 L 3 26 Z" />
      <rect x="18" y="25" width="4" height="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </>
  ),
  // UMP-45: Distinct tactical submachine gun with straight forward-curved magazine & skeleton stock
  ump45: (
    <>
      <path d="M 10 14 L 48 14 L 48 16 L 56 16 L 56 19 L 46 20 L 46 24 L 18 24 L 10 22 Z" />
      <rect x="16" y="12" width="28" height="2.5" rx="0.5" />
      <path d="M 16 23 L 24 23 L 22 37 L 15 36 Z" />
      <path d="M 33 22 L 40 22 L 34 42 L 28 41 Z" />
      <path d="M 2 17 L 10 15 L 10 21 L 2 24 Z" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="56" y="16.5" width="6" height="3" rx="0.5" />
    </>
  ),
  // Vector: Super-V heavy slanted forward lower receiver, short shroud, top rail & reflex sight
  vector: (
    <>
      <path d="M 14 14 L 44 14 L 44 20 L 40 20 L 38 29 L 28 30 L 28 24 L 14 24 Z" />
      <path d="M 18 24 L 26 24 L 24 37 L 17 36 Z" />
      <path d="M 31 29 L 37 29 L 33 42 L 28 41 Z" />
      <rect x="16" y="12" width="28" height="2" />
      <path d="M 24 7 L 34 7 L 34 12 L 24 12 Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="44" y="16.5" width="12" height="3.5" rx="1" />
      <path d="M 3 16 L 14 16 L 14 22 L 5 24 Z" />
    </>
  ),
  // M416: Free-float rail handguard, STANAG mag, CTR stock, buffer tube, flash hider
  m416: (
    <>
      <path d="M 18 14 L 38 14 L 38 22 L 22 22 L 18 19 Z" />
      <rect x="38" y="14" width="20" height="7.5" rx="1" />
      <rect x="16" y="12" width="42" height="2" />
      <rect x="58" y="16" width="14" height="3" />
      <rect x="72" y="15" width="4" height="5" rx="1" />
      <path d="M 20 22 L 27 22 L 25 35 L 19 34 Z" />
      <path d="M 33 21 L 41 21 L 37 38 L 30 37 Z" />
      <rect x="10" y="15" width="8" height="3.5" />
      <path d="M 2 13 L 14 15 L 14 22 L 2 24 Z" />
    </>
  ),
  // AKM: Stamped receiver, wood handguard, deep curved 7.62 banana mag, slant muzzle, solid stock
  akm: (
    <>
      <path d="M 20 15 L 42 15 L 42 22 L 22 22 L 20 18 Z" />
      <path d="M 42 15 L 56 15 L 55 22 L 42 22 Z" />
      <rect x="56" y="16.5" width="16" height="3" />
      <path d="M 70 14 L 72 14 L 72 19 L 70 19 Z" />
      <path d="M 72 16 L 76 15 L 76 19 L 72 19 Z" />
      <path d="M 22 22 L 28 22 L 26 35 L 21 34 Z" />
      <path d="M 34 21 Q 44 25 38 39 L 30 37 Q 36 26 29 21 Z" />
      <path d="M 2 17 L 20 16 L 20 23 L 3 26 Z" />
    </>
  ),
  // S686: Classic double barrel hunting shotgun, break-action, long clean twin barrels, elegant wooden stock
  s686: (
    <>
      <rect x="28" y="16" width="14" height="6.5" rx="1" />
      <rect x="42" y="16" width="34" height="5" />
      <path d="M 42 21 L 54 21 L 52 23 L 42 23 Z" />
      <path d="M 2 17 Q 16 16 28 20 L 28 23 Q 14 27 2 27 Z" />
      <path d="M 25 22 Q 28 25 26 28" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </>
  ),
  // S1897: Pump-action trench shotgun with lower tube mag, wooden pump grip, exposed hammer
  s1897: (
    <>
      <rect x="22" y="15" width="16" height="7" rx="1" />
      <rect x="38" y="15.5" width="36" height="4" />
      <rect x="38" y="20" width="28" height="3" />
      <rect x="44" y="19" width="14" height="5.5" rx="1.5" />
      <path d="M 3 17 Q 14 16 22 19 L 22 23 Q 12 26 3 27 Z" />
      <circle cx="21" cy="15" r="1.5" />
    </>
  ),
  // Kar98k: Bolt-action vintage rifle, turned-down bolt handle, full wood stock, slim barrel & hood sight
  kar98k: (
    <>
      <rect x="24" y="15" width="18" height="5" />
      <path d="M 18 16 L 68 16 L 68 21 L 18 21 Z" />
      <rect x="68" y="16.5" width="8" height="3" />
      <path d="M 74 14 L 76 14 L 76 17 L 74 17 Z" />
      <circle cx="33" cy="18" r="2.5" />
      <path d="M 26 10 L 48 10 L 48 14 L 26 14 Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M 2 17 Q 12 16 18 18 L 18 22 Q 10 26 2 26 Z" />
    </>
  ),
  // AWM: Heavy Magnum sniper rifle with thumbhole green stock, long fluted barrel, huge dual brake, military scope
  awm: (
    <>
      <path d="M 20 15 L 42 15 L 40 22 L 20 22 Z" />
      <rect x="42" y="15" width="16" height="6" />
      <rect x="58" y="16" width="16" height="3.5" />
      <rect x="74" y="14.5" width="6" height="6.5" rx="1" />
      <rect x="34" y="21" width="8" height="8" rx="1" />
      <path d="M 22 7 L 50 7 L 52 13 L 20 13 Z" />
      <path d="M 4 14 L 20 15 L 20 22 L 14 24 L 4 25 Z" />
      <circle cx="12" cy="19" r="3" fill="#000" />
    </>
  ),
  pistol: (
    <>
      <rect x="14" y="16" width="28" height="7" rx="1.5" />
      <path d="M 14 23 L 21 23 L 19 36 L 13 35 Z" />
      <rect x="42" y="18" width="6" height="3" />
    </>
  ),
  smg: (
    <>
      <rect x="12" y="15" width="36" height="8" rx="1.5" />
      <rect x="48" y="17" width="10" height="3.5" />
      <path d="M 16 23 L 23 23 L 21 36 L 15 35 Z" />
      <path d="M 28 23 L 34 23 L 31 39 L 26 38 Z" />
    </>
  ),
  ar: (
    <>
      <rect x="16" y="14" width="36" height="8" rx="1.5" />
      <rect x="52" y="16.5" width="18" height="3" />
      <path d="M 18 22 L 25 22 L 23 35 L 17 34 Z" />
      <path d="M 31 22 Q 38 25 35 38 L 29 37 Q 33 26 27 22 Z" />
      <path d="M 4 14 L 16 15 L 16 22 L 4 24 Z" />
    </>
  ),
  shotgun: (
    <>
      <rect x="24" y="16" width="46" height="5.5" rx="1" />
      <rect x="38" y="21" width="16" height="3.5" rx="1" />
      <path d="M 3 16 Q 16 16 24 19 L 24 23 Q 12 26 3 26 Z" />
    </>
  ),
  sniper: (
    <>
      <rect x="18" y="16" width="54" height="4.5" />
      <rect x="72" y="15" width="5" height="6.5" rx="1" />
      <path d="M 26 9 L 46 9 L 46 14 L 26 14 Z" />
      <path d="M 3 15 L 18 16 L 18 22 L 3 25 Z" />
    </>
  )
};

export default function GunIcon({ id, color = '#fff', className = '' }) {
  const icon = SHAPES[id] || SHAPES[id?.toLowerCase()] || SHAPES.ar;
  return (
    <svg viewBox="-2 0 82 44" className={className} fill={color} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.8))' }}>
      {icon}
    </svg>
  );
}
