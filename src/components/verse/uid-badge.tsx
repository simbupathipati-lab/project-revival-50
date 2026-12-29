import {useState} from 'react';
import {Check, Copy} from 'lucide-react';
import {formatUid} from '@/lib/verse/uid';

type UidBadgeProps = {
  uid?: string | null | undefined;
  copyable?: boolean;
  subtle?: boolean;
  fallbackText?: string | undefined;
};

/** Displays a player's custom @uid handle with optional one-click clipboard copy. */
export function UidBadge({uid, copyable = false, subtle = false, fallbackText}: UidBadgeProps) {
  const [copied, setCopied] = useState(false);
  const formatted = formatUid(uid);

  if (!formatted) {
    return fallbackText ? <span className="uid-pill uid-empty">{fallbackText}</span> : null;
  }

  if (!copyable) {
    return <span className={`uid-pill${subtle ? ' uid-subtle' : ''}`}>{formatted}</span>;
  }

  const copy = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    void navigator.clipboard?.writeText(formatted).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <button
      type="button"
      className={`uid-pill uid-copy${copied ? ' copied' : ''}`}
      onClick={copy}
      aria-label={copied ? `Copied ${formatted}` : `Copy UID ${formatted}`}
      title={copied ? 'Copied!' : 'Click to copy UID'}
    >
      <span>{formatted}</span>
      {copied ? <Check size={12} aria-hidden="true"/> : <Copy size={12} aria-hidden="true"/>}
    </button>
  );
}
