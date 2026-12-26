import type { EquipSlot, MaterialId } from '../game/types';

export function ItemIcon({
  slot,
  color = '#cbd5e1',
  className = 'w-6 h-6',
}: {
  slot: EquipSlot;
  color?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color }} aria-hidden="true">
      {slot === 'arma_principal' && (
        <>
          <path d="M3 13h14l4-2v4l-4-2" />
          <path d="M6 13l-2 5h3l2-5" />
          <path d="M11 10h5" />
        </>
      )}
      {slot === 'arma_secundaria' && (
        <>
          <path d="M4 11h13l2-1v3l-2-1" />
          <path d="M7 11l-1.5 6h3L10 11" />
        </>
      )}
      {slot === 'casco' && (
        <>
          <path d="M5 13a7 7 0 0 1 14 0v4l-3 2H8l-3-2v-4Z" />
          <path d="M8 12h8l-1 3H9l-1-3Z" fill="currentColor" fillOpacity="0.22" />
        </>
      )}
      {slot === 'armadura' && (
        <>
          <path d="M7 4h10l3 4-2 3v9H6v-9L4 8l3-4Z" />
          <path d="M9 9h6v4H9Z" fill="currentColor" fillOpacity="0.2" />
        </>
      )}
      {slot === 'guantes' && (
        <>
          <path d="M7 12V6a1.5 1.5 0 0 1 3 0v4" />
          <path d="M10 10V5a1.5 1.5 0 0 1 3 0v5" />
          <path d="M13 10V6.5a1.5 1.5 0 0 1 3 0V14a5 5 0 0 1-5 5H9a4 4 0 0 1-4-4v-3a1.5 1.5 0 0 1 2 0Z" />
        </>
      )}
      {slot === 'botas' && (
        <>
          <path d="M7 5h6v8l5 2v4H6v-4l1-2V5Z" />
          <path d="M6 16h12" />
        </>
      )}
      {slot === 'accesorio' && (
        <>
          <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.2" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        </>
      )}
      {slot === 'nucleo' && (
        <>
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="currentColor" fillOpacity="0.16" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

export function MaterialIcon({
  id,
  color,
  className = 'w-4 h-4',
}: {
  id: MaterialId;
  color: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" style={{ color }} aria-hidden="true">
      {id === 'aleacion_lunar' && <polygon points="5,8 12,4 19,8 19,16 12,20 5,16" fill="currentColor" fillOpacity="0.2" />}
      {id === 'biomasa' && <circle cx="12" cy="12" r="7" fill="currentColor" fillOpacity="0.24" />}
      {id === 'nucleo_energetico' && <polygon points="12,3 19,12 12,21 5,12" fill="currentColor" fillOpacity="0.24" />}
      {id === 'cristal_evolucion' && <path d="M12 3l6 6-3 12H9L6 9l6-6Z" fill="currentColor" fillOpacity="0.24" />}
      {id === 'adn_mutante' && (
        <>
          <path d="M7 4c0 5 10 5 10 10s-10 5-10 6" />
          <path d="M17 4c0 5-10 5-10 10s10 5 10 6" />
        </>
      )}
    </svg>
  );
}
