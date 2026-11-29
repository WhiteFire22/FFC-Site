import React from 'react';
import { Sparkles, X, Tag as TagIcon, Percent } from 'lucide-react';
import { getTagVisualConfig, CustomerTagRule, BUILT_IN_TAG_RULES } from '../lib/customerTags';
import { cn } from '../lib/utils';

export interface CustomerTagBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tag: string;
  onRemove?: () => void;
  onClick?: () => void;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showRulePill?: boolean;
  rules?: CustomerTagRule[];
  className?: string;
}

export const CustomerTagBadge: React.FC<CustomerTagBadgeProps> = ({
  tag,
  onRemove,
  onClick,
  size = 'sm',
  showRulePill = false,
  rules = BUILT_IN_TAG_RULES,
  className
}) => {
  const config = getTagVisualConfig(tag, rules);

  const sizeClasses = {
    xs: 'text-[9px] py-0.5 px-1.5 gap-1 rounded-md leading-tight',
    sm: 'text-[10px] py-0.5 px-2 gap-1 rounded-md leading-tight',
    md: 'text-xs py-1 px-2.5 gap-1.5 rounded-lg',
    lg: 'text-sm py-1.5 px-3 gap-2 rounded-xl'
  };

  const iconSizes = {
    xs: 9,
    sm: 10,
    md: 12,
    lg: 14
  };

  return (
    <span
      onClick={onClick}
      className={cn(
        "inline-flex items-center font-bold transition-all border select-none",
        sizeClasses[size],
        config.bgClass,
        config.textClass,
        config.borderClass,
        config.glowClass,
        onClick && "cursor-pointer hover:scale-105 active:scale-95",
        className
      )}
    >
      {config.isAutomated ? (
        <Sparkles 
          size={iconSizes[size]} 
          className={cn(
            "shrink-0",
            config.rule?.colorTheme === 'amber-gold' ? "text-amber-600 animate-pulse" :
            config.rule?.colorTheme === 'emerald-green' ? "text-emerald-600 animate-pulse" :
            config.rule?.colorTheme === 'purple-royal' ? "text-purple-600 animate-pulse" :
            "text-indigo-600"
          )} 
        />
      ) : (
        <TagIcon size={iconSizes[size]} className="shrink-0 text-slate-400" />
      )}

      <span className="truncate">{tag}</span>

      {showRulePill && config.isAutomated && (
        <span className={cn(
          "inline-flex items-center gap-0.5 px-1.5 py-0.2 text-[9px] font-black uppercase tracking-wider rounded-md ml-1 shadow-2xs",
          config.badgeClass
        )}>
          <Percent size={9} />
          {config.rule?.discountPercent}% OFF
        </span>
      )}

      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className={cn(
            "p-0.5 rounded-full hover:bg-black/10 transition-colors ml-0.5 cursor-pointer",
            config.isAutomated ? "text-amber-800 hover:text-amber-950" : "text-slate-500 hover:text-slate-800"
          )}
          title="Remove tag"
        >
          <X size={iconSizes[size]} />
        </button>
      )}
    </span>
  );
};

export default CustomerTagBadge;
