import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  glass?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, className = '', glass = false }) => {
  return (
    <div
      className={`${
        glass ? 'glass-surface' : 'surface-card'
      } rounded-2xl p-4 sm:p-5 transition-colors ${className}`}
    >
      {children}
    </div>
  );
};
