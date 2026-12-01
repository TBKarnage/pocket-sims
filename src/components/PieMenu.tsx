import React from 'react';
import { CloseIcon, PlumbobIcon } from './Icons';

export interface PieMenuAction {
  id: string;
  label: string;
  badge?: string;
  onSelect: () => void;
}

interface PieMenuProps {
  title: string;
  subtitle?: string;
  screenX: number;
  screenY: number;
  actions: PieMenuAction[];
  onClose: () => void;
}

export const PieMenu: React.FC<PieMenuProps> = ({
  title,
  subtitle,
  screenX,
  screenY,
  actions,
  onClose,
}) => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 960;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 680;

  const menuWidth = Math.min(256, vw - 24);
  const estHeight = 64 + actions.length * 42;
  const left = Math.max(12, Math.min(vw - menuWidth - 12, screenX - menuWidth * 0.5));
  const top = Math.max(58, Math.min(vh - estHeight - 96, screenY - estHeight * 0.45));

  return (
    <div
      className="pie-menu-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        id="sim-pie-menu"
        className="pie-menu-card"
        style={{ left: `${left}px`, top: `${top}px`, width: `${menuWidth}px` }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`${title} actions`}
      >
        <div className="pie-menu-header">
          <div className="pie-menu-title-wrap">
            <PlumbobIcon size={16} />
            <div>
              <div className="pie-menu-title">{title}</div>
              {subtitle && <div className="pie-menu-subtitle">{subtitle}</div>}
            </div>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close menu"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="pie-menu-options">
          {actions.map((act) => (
            <button
              key={act.id}
              type="button"
              className="pie-option-btn"
              onClick={() => {
                act.onSelect();
                onClose();
              }}
            >
              <span>{act.label}</span>
              {act.badge && <span className="pie-option-badge">{act.badge}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
