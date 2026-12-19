import React from 'react';

interface SecurityFieldsProps {
  csrfToken: string;
  honeypot: string;
  onHoneypotChange: (value: string) => void;
}

export const SecurityFields: React.FC<SecurityFieldsProps> = ({
  csrfToken,
  honeypot,
  onHoneypotChange,
}) => {
  return (
    <>
      <input type="hidden" name="csrf_token" value={csrfToken} readOnly />
      <div
        className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
        aria-hidden="true"
      >
        <label htmlFor="hp_website_confirm">Não preencha este campo</label>
        <input
          id="hp_website_confirm"
          type="text"
          name="website_confirm"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => onHoneypotChange(e.target.value)}
        />
      </div>
    </>
  );
};
