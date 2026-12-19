import React from 'react';

interface LinkedTextProps {
  text: string;
  onHashtagClick: (tag: string) => void;
  className?: string;
}

const SPLIT_HASHTAG_REGEX = /(#[\p{L}\p{N}_]+)/gu;
const IS_HASHTAG_REGEX = /^#[\p{L}\p{N}_]+$/u;

export const LinkedText: React.FC<LinkedTextProps> = ({
  text,
  onHashtagClick,
  className = 'text-slate-800 dark:text-slate-200',
}) => {
  const parts = text.split(SPLIT_HASHTAG_REGEX);

  return (
    <p className={`${className} whitespace-pre-wrap break-words leading-relaxed`}>
      {parts.map((part, index) => {
        if (IS_HASHTAG_REGEX.test(part)) {
          const tag = part.substring(1);
          return (
            <button
              type="button"
              key={`${tag}-${index}`}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline font-medium inline"
              onClick={(e) => {
                e.stopPropagation();
                onHashtagClick(tag);
              }}
            >
              {part}
            </button>
          );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </p>
  );
};
