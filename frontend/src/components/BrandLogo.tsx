import React from 'react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  subtitle?: string;
  to?: string;
  dark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  subtitle = 'Your Campus. Your Knowledge. One AI.',
  to = '/',
  dark = false,
}) => {
  return (
    <Link to={to} className="flex items-center gap-3 self-start">
      <div
        className={`w-9 h-9 rounded flex items-center justify-center shrink-0 shadow-sm ${
          dark
            ? 'bg-light-secondary text-light-on-secondary'
            : 'bg-light-primary text-light-on-primary'
        }`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3L2 8L12 13L22 8L12 3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M6 10.5V16C6 17.6569 8.68629 19 12 19C15.3137 19 18 17.6569 18 16V10.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="19" cy="15" r="2" fill="currentColor" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span
          className={`font-headline text-title-lg leading-tight ${
            dark ? 'text-light-on-primary' : 'text-light-primary'
          }`}
        >
          CampusGPT
        </span>
        {subtitle && (
          <span
            className={`font-label text-label-sm ${
              dark ? 'text-light-inverse-primary' : 'text-light-outline'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </Link>
  );
};
