import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface DottedFaqItem {
  q: string;
  a: string;
}

export interface DottedFaqAccordionProps {
  items: readonly DottedFaqItem[];
  defaultOpenIndex?: number | null;
  supportNote?: React.ReactNode;
}

export const DottedFaqAccordion: React.FC<DottedFaqAccordionProps> = ({
  items,
  defaultOpenIndex = 0,
  supportNote,
}) => {
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);

  return (
    <div>
      <div className="fc-faq-card">
        {items.map((item, idx) => {
          const isOpen = openIndex === idx;
          const panelId = `fc-faq-panel-${idx}`;
          return (
            <div key={item.q} className={`fc-faq-item ${isOpen ? 'is-open' : ''}`}>
              <h3 className="m-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="fc-faq-trigger"
                >
                  <span>{item.q}</span>
                  <ChevronDown className="fc-faq-chevron" aria-hidden="true" />
                </button>
              </h3>
              <div id={panelId} className="fc-faq-panel">
                <div className="fc-faq-panel-inner">
                  <p className="m-0 pb-5 pr-6 text-[15.5px] leading-[1.68] text-[var(--ink-muted)]">
                    {item.a}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {supportNote && (
        <p className="mt-5 text-center text-[15px] font-medium text-[var(--ink-muted)]">
          {supportNote}
        </p>
      )}
    </div>
  );
};
