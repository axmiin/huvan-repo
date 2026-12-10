'use client';
import { useEffect } from 'react';

// Shared dialog: centred card on desktop, bottom sheet on phones. Esc or a click on the backdrop closes it.
export const Modal = ({ title, subtitle, onClose, children, wide }) => {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="dlg-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'dlg' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dlg-head">
          <div>
            <div className="dlg-title">{title}</div>
            {subtitle && <div className="dlg-sub">{subtitle}</div>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="dlg-body">{children}</div>
      </div>
    </div>
  );
};

// Page title row with optional subtitle and action buttons.
export const PageHead = ({ title, sub, children }) => (
  <div className="page-head">
    <div>
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
    {children && <div className="page-actions">{children}</div>}
  </div>
);
