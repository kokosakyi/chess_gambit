import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { OPENINGS_CATALOG } from '../data/openingsCatalog';

interface CatalogDialogProps {
  open: boolean;
  onClose: () => void;
  onSelectOpening: (id: string) => void;
}

export const CatalogDialog: React.FC<CatalogDialogProps> = ({
  open,
  onClose,
  onSelectOpening,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      aria-labelledby="catalog-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="stage-header-row">
        <div>
          <h2 id="catalog-dialog-title" style={{ margin: 0, fontFamily: "'Instrument Serif', Georgia, serif", fontSize: '1.6rem', fontWeight: 400 }}>
            Starter Openings Pack (400–900 ELO)
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.86rem', color: 'var(--muted)' }}>
            Episode 1 is live right now. Episodes 2–4 plug straight into the same JSON screenplay & audio-sync engine.
          </p>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close openings catalog"
          onClick={onClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="catalog-grid">
        {OPENINGS_CATALOG.map((item) => {
          const isAvailable = item.status === 'available';
          return (
            <article
              key={item.id}
              className={`catalog-card ${isAvailable ? 'available' : ''}`}
            >
              <div className="stage-header-row" style={{ marginBottom: 0 }}>
                <span className="chapter-pill">
                  {item.side === 'white' ? 'As White' : 'As Black'} · {item.eloRange}
                </span>
                <span className="tag-pill">
                  {isAvailable ? 'Playable Pilot' : 'Roadmap'}
                </span>
              </div>
              <h3 style={{ margin: 0, fontFamily: "'Instrument Serif', Georgia, serif", fontSize: '1.3rem', fontWeight: 400 }}>
                {item.title}
              </h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
                {item.tagline}
              </p>
              <div className="tag-row">
                {item.themes.map((t) => (
                  <span key={t} className="tag-pill">
                    {t}
                  </span>
                ))}
              </div>
              {isAvailable ? (
                <button
                  type="button"
                  className="primary-btn"
                  style={{ marginTop: '0.35rem' }}
                  onClick={() => {
                    onSelectOpening(item.id);
                    onClose();
                  }}
                >
                  Open Episode 1
                </button>
              ) : (
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', marginTop: '0.35rem' }}>
                  {item.durationLabel}
                </span>
              )}
            </article>
          );
        })}
      </div>
    </dialog>
  );
};
