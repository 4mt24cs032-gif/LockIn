import React from 'react';
import { Inbox } from 'lucide-react';
import { Button } from './Button';

/**
 * Centered empty-state placeholder with icon, copy, and optional CTA.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description = 'There are no items to display right now.',
  actionLabel,
  onAction,
  action,
  className = '',
}) {
  const renderIcon = () => {
    if (React.isValidElement(Icon)) return Icon;
    if (Icon) return <Icon className="h-6 w-6" />;
    return <Inbox className="h-6 w-6" />;
  };

  const renderAction = () => {
    if (React.isValidElement(action)) {
      return <div className="mt-4">{action}</div>;
    }
    if (action && typeof action === 'object' && action.label) {
      return (
        <Button className="mt-4" size="sm" onClick={action.onClick}>
          {action.label}
        </Button>
      );
    }
    if (actionLabel && onAction) {
      return (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      );
    }
    return null;
  };

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-6 py-12 text-center ${className}`}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-text-muted">
        {renderIcon()}
      </div>
      <h3 className="text-base font-semibold text-text">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-text-muted">{description}</p>
      )}
      {renderAction()}
    </div>
  );
}

export default EmptyState;
