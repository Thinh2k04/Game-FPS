import React from 'react';

export default function Loading() {
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-ink">
      <div className="font-display text-6xl font-bold tracking-[.3em] text-gold txt-shadow">SCHOOL ROYALE</div>
      <div className="mt-8 h-1.5 w-72 overflow-hidden rounded bg-white/10">
        <div className="h-full w-full rounded" style={{ animation: 'bgmove 1.2s linear infinite', backgroundImage: 'linear-gradient(90deg,#ffd24a,#fff2b0,#ffd24a)', backgroundSize: '200% 100%' }} />
      </div>
      <div className="mt-4 text-sm tracking-[.3em] text-white/60">ĐANG TẢI BẢN ĐỒ...</div>
    </div>
  );
}
