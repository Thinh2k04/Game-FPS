import React from 'react';

// Simple silhouette icons per weapon id / category
const SHAPES = {
  pistol: <><rect x="14" y="14" width="30" height="9" rx="2" /><rect x="14" y="20" width="9" height="16" rx="2" /><rect x="44" y="16" width="8" height="4" /></>,
  p92: <><rect x="16" y="15" width="28" height="8" rx="2" /><rect x="16" y="21" width="8" height="15" rx="2" /><rect x="44" y="17" width="6" height="3" /></>,
  deagle: <><rect x="12" y="13" width="32" height="10" rx="2" /><rect x="12" y="21" width="10" height="16" rx="2" /><rect x="44" y="15" width="8" height="5" /></>,
  smg: <><rect x="8" y="14" width="42" height="9" rx="2" /><rect x="22" y="22" width="7" height="18" rx="1" /><rect x="10" y="22" width="9" height="14" rx="2" /><rect x="50" y="16" width="10" height="4" /><rect x="2" y="15" width="7" height="7" /></>,
  uzi: <><rect x="12" y="14" width="36" height="10" rx="2" /><rect x="26" y="22" width="6" height="18" rx="1" /><rect x="48" y="17" width="8" height="4" /><rect x="4" y="16" width="8" height="6" /></>,
  ump45: <><rect x="8" y="14" width="44" height="9" rx="2" /><rect x="24" y="22" width="7" height="18" rx="1" /><rect x="10" y="22" width="9" height="14" rx="2" /><rect x="52" y="16" width="10" height="4" /><rect x="0" y="15" width="8" height="7" /></>,
  vector: <><rect x="10" y="13" width="38" height="12" rx="2" /><rect x="28" y="22" width="6" height="18" rx="1" /><rect x="14" y="23" width="8" height="12" rx="2" /><rect x="48" y="16" width="10" height="4" /></>,
  ar: <><rect x="4" y="13" width="50" height="9" rx="2" /><rect x="30" y="21" width="7" height="17" rx="1" /><rect x="16" y="21" width="9" height="13" rx="2" /><rect x="54" y="15" width="12" height="4" /><rect x="0" y="12" width="10" height="11" rx="2" /><rect x="22" y="9" width="12" height="4" /></>,
  m416: <><rect x="4" y="13" width="52" height="9" rx="2" /><rect x="28" y="21" width="7" height="18" rx="1" /><rect x="15" y="21" width="8" height="14" rx="2" /><rect x="56" y="15" width="14" height="4" /><rect x="0" y="11" width="10" height="13" rx="2" /><rect x="22" y="9" width="14" height="4" /></>,
  akm: <><rect x="4" y="13" width="52" height="9" rx="2" /><rect x="29" y="21" width="8" height="19" rx="2" transform="rotate(-10 29 21)" /><rect x="15" y="21" width="8" height="14" rx="2" /><rect x="56" y="15" width="14" height="4" /><rect x="0" y="12" width="11" height="11" rx="2" /></>,
  shotgun: <><rect x="4" y="14" width="56" height="6" rx="2" /><rect x="20" y="20" width="22" height="5" rx="2" /><rect x="0" y="12" width="14" height="12" rx="3" /><rect x="14" y="24" width="8" height="12" rx="2" /><rect x="60" y="15" width="8" height="4" /></>,
  s686: <><rect x="2" y="14" width="60" height="6" rx="2" /><rect x="22" y="19" width="18" height="4" rx="1" /><rect x="0" y="13" width="16" height="11" rx="3" /><rect x="16" y="24" width="7" height="10" rx="2" /><rect x="62" y="15" width="6" height="4" /></>,
  s1897: <><rect x="4" y="14" width="58" height="7" rx="2" /><rect x="24" y="20" width="18" height="6" rx="2" /><rect x="0" y="12" width="15" height="12" rx="3" /><rect x="15" y="24" width="8" height="12" rx="2" /><rect x="62" y="15" width="6" height="4" /></>,
  sniper: <><rect x="0" y="14" width="66" height="6" rx="2" /><rect x="20" y="7" width="22" height="6" rx="3" /><rect x="0" y="12" width="14" height="12" rx="3" /><rect x="30" y="20" width="7" height="14" rx="1" /><rect x="66" y="15" width="10" height="4" /></>,
  kar98k: <><rect x="0" y="14" width="66" height="6" rx="2" /><rect x="22" y="7" width="22" height="6" rx="3" /><rect x="0" y="12" width="15" height="11" rx="3" /><rect x="28" y="20" width="6" height="12" rx="1" /><rect x="66" y="15" width="8" height="3" /></>,
  awm: <><rect x="0" y="13" width="70" height="7" rx="2" /><rect x="22" y="6" width="26" height="7" rx="3" /><rect x="0" y="11" width="16" height="14" rx="3" /><rect x="30" y="20" width="8" height="15" rx="1" /><rect x="70" y="15" width="10" height="4" /></>
};

export default function GunIcon({ id, color = '#fff', className = '' }) {
  const icon = SHAPES[id] || SHAPES[id?.toLowerCase()] || SHAPES.ar;
  return (
    <svg viewBox="-2 0 82 44" className={className} fill={color} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.8))' }}>
      {icon}
    </svg>
  );
}
