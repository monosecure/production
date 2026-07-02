import React from 'react';
import './Marquee.css';

const items = [
  'WEB DEVELOPMENT',
  'PAYMENT INTEGRATIONS',
  'PERFORMANCE & SEO',
  'MAINTENANCE & SUPPORT',
  'CYBERSECURITY — COMING SOON',
  'E-COMMERCE',
  'SHOPIFY · WOOCOMMERCE',
  'CUSTOM STOREFRONTS',
];

interface MarqueeProps {
  variant?: 'default' | 'square-dots';
}

const Marquee: React.FC<MarqueeProps> = ({ variant = 'default' }) => {
  if (variant === 'square-dots') {
    return (
      <div className="marquee-square-dots" aria-hidden="true">
        <div className="marquee-square-dots__track" />
      </div>
    );
  }

  return (
    <div className="marquee">
      <div className="marquee__track">
        {items.map((item, i) => (
          <span key={i} className="marquee__item">
            {item} <span className="marquee__dot" aria-hidden="true">•</span>
          </span>
        ))}
      </div>
      <div className="marquee__track" aria-hidden="true">
        {items.map((item, i) => (
          <span key={i} className="marquee__item">
            {item} <span className="marquee__dot" aria-hidden="true">•</span>
          </span>
        ))}
      </div>
    </div>
  );
};

export default Marquee;
