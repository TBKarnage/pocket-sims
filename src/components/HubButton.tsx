import React from 'react';
import { ArrowLeftIcon } from './Icons';

export const HubButton: React.FC = () => {
  const handleNavigateHub = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const host = window.location.hostname;
    const isGamesHub = host === 'games.burks.pro';

    let cameFromRoot = false;
    if (isGamesHub && document.referrer) {
      try {
        const ref = new URL(document.referrer);
        cameFromRoot = ref.hostname === 'games.burks.pro' && (ref.pathname === '/' || ref.pathname === '');
      } catch {
        cameFromRoot = false;
      }
    }

    const performNav = () => {
      if (isGamesHub && cameFromRoot && window.history.length > 1) {
        window.history.back();
      } else if (isGamesHub) {
        window.location.assign('/');
      } else {
        window.location.assign('https://games.burks.pro/');
      }
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => void;
    };
    if (typeof docWithVT.startViewTransition === 'function') {
      docWithVT.startViewTransition(performNav);
    } else {
      performNav();
    }
  };

  return (
    <button
      id="hub-back-button"
      type="button"
      className="hud-pill-btn hub-btn"
      onClick={handleNavigateHub}
      title="Return to Games Hub"
      aria-label="Return to Games Hub"
    >
      <ArrowLeftIcon size={15} />
      <span>Hub</span>
    </button>
  );
};
