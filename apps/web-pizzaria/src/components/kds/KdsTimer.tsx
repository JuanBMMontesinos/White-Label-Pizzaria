'use client';

import { useState, useEffect } from 'react';

interface KdsTimerProps {
  createdAt: string;
  className?: string;
}

export function KdsTimer({ createdAt, className = '' }: KdsTimerProps) {
  const [elapsedSec, setElapsedSec] = useState<number>(() => {
    const start = new Date(createdAt).getTime();
    return Math.max(0, Math.floor((Date.now() - start) / 1000));
  });

  useEffect(() => {
    const update = () => {
      const start = new Date(createdAt).getTime();
      setElapsedSec(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [createdAt]);

  const minutes = Math.floor(elapsedSec / 60);
  const seconds = elapsedSec % 60;
  const hours = Math.floor(minutes / 60);

  const formattedTime =
    hours > 0
      ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m`
      : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // Color Coding Requirements:
  // Verde: Menos de 15 minutos desde o pedido.
  // Amarelo: Entre 15 e 30 minutos.
  // Vermelho piscante: Acima de 30 minutos (alerta de atraso).
  let badgeStyle = '';
  let dotColor = '';
  let statusLabel = '';

  if (minutes < 15) {
    badgeStyle =
      'bg-emerald-950/90 border border-emerald-500/60 text-emerald-300 shadow-sm shadow-emerald-950/50';
    dotColor = 'bg-emerald-400';
    statusLabel = 'No prazo';
  } else if (minutes < 30) {
    badgeStyle =
      'bg-amber-950/90 border border-amber-500/70 text-amber-300 shadow-sm shadow-amber-950/50';
    dotColor = 'bg-amber-400';
    statusLabel = 'Atenção';
  } else {
    badgeStyle =
      'bg-rose-950 border-2 border-rose-500 text-rose-200 animate-pulse ring-2 ring-rose-500/40 shadow-md shadow-rose-950/80';
    dotColor = 'bg-rose-400 animate-ping';
    statusLabel = 'Atrasado!';
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-bold tracking-wider ${badgeStyle} ${className}`}
      title={`Tempo decorrido: ${minutes} minutos. Status: ${statusLabel}`}
    >
      <span className={`inline-block w-2 h-2 rounded-full ${dotColor}`} />
      <span className="text-[13px]">{formattedTime}</span>
      {minutes >= 30 && (
        <span className="text-[11px] font-sans font-extrabold uppercase ml-0.5 tracking-normal text-rose-300">
          ⚠️ &gt;30m
        </span>
      )}
    </div>
  );
}
