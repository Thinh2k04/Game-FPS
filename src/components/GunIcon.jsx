import React from 'react';

// Simple silhouette icons per weapon id
const SHAPES = {
  pistol: <><rect x="14" y="14" width="30" height="9" rx="2" /><rect x="14" y="20" width="9" height="16" rx="2" /><rect x="44" y="16" width="8" height="4" /></>,
  smg: <><rect x="8" y="14" width="42" height="9" rx="2" /><rect x="22" y="22" width="7" height="18" rx="1" /><rect x="10" y="22" width="9" height="14" rx="2" /><rect x="50" y="16" width="10" height="4" /><rect x="2" y="15" width="7" height="7" /></>,
  ar: <><rect x="4" y="13" width="50" height="9" rx="2" /><rect x="30" y="21" width="7" height="17" rx="1" /><rect x="16" y="21" width="9" height="13" rx="2" /><rect x="54" y="15" width="12" height="4" /><rect x="0" y="12" width="10" height="11" rx="2" /><rect x="22" y="9" width="12" height="4" /></>,
  shotgun: <><rect x="4" y="14" width="56" height="6" rx="2" /><rect x="20" y="20" width="22" height="5" rx="2" /><rect x="0" y="12" width="14" height="12" rx="3" /><rect x="14" y="24" width="8" height="12" rx="2" /><rect x="60" y="15" width="8" height="4" /></>,
  sniper: <><rect x="0" y="14" width="66" height="6" rx="2" /><rect x="20" y="7" width="22" height="6" rx="3" /><rect x="0" y="12" width="14" height="12" rx="3" /><rect x="30" y="20" width="7" height="14" rx="1" /><rect x="66" y="15" width="10" height="4" /></>
};

export default function GunIcon({ id, color = '#fff', className = '' }) {
  return (
    <svg viewBox="-2 0 80 44" className={className} fill={color} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.8))' }}>
      {SHAPES[id] || null}
    </svg>
  );
}
