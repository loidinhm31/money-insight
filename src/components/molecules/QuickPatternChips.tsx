import { useState } from "react";
import { Button, CategoryIcon } from "../atoms";
import { cn, type QuickPattern } from "../../lib";
import { resolveQuickPatternMoreExpanded } from "../../lib/transaction-quick-fill-helpers";
import { getSuggestedPatternAmount } from "../organisms/transaction-form-helpers";

export interface QuickPatternChipsProps {
    patterns: readonly QuickPattern[];
    /** Stale/overflow patterns, collapsed behind a "More" toggle and only rendered when expanded. */
    morePatterns?: readonly QuickPattern[];
    activePatternId?: string | null;
    onSelect: (pattern: QuickPattern) => void;
    formatAmount: (amount: number, currency: string) => string;
    getIcon?: (category: string) => string | undefined;
}

type QuickPatternChipProps = Pick<QuickPatternChipsProps, "onSelect" | "formatAmount" | "getIcon"> & {
    pattern: QuickPattern;
    isActive: boolean;
};

/** One learned quick-entry chip; long category/note/account text truncates inside the pill. */
function QuickPatternChip({ pattern, isActive, onSelect, formatAmount, getIcon }: QuickPatternChipProps) {
    const iconName = getIcon?.(pattern.category);
    const suggestedAmount = getSuggestedPatternAmount(pattern);
    const formattedAmount = suggestedAmount ? formatAmount(suggestedAmount, pattern.currency) : null;
    const ariaLabel = [pattern.category, pattern.note, formattedAmount, pattern.account].filter(Boolean).join(", ");

    return (
        <Button
            type="button"
            size="sm"
            variant={isActive ? "default" : "outline"}
            aria-pressed={isActive}
            aria-label={`Quick add: ${ariaLabel}`}
            title={ariaLabel}
            onClick={() => onSelect(pattern)}
            className="h-auto min-h-8 max-w-full min-w-0 overflow-hidden gap-1.5 rounded-full px-3 py-1.5 text-xs font-normal"
        >
            {iconName ? <CategoryIcon name={iconName} className="shrink-0" /> : null}
            <span className="min-w-0 max-w-[8rem] truncate font-medium">{pattern.category}</span>
            {pattern.note ? (
                <span
                    className={cn(
                        "min-w-0 max-w-[10rem] truncate",
                        isActive ? "text-primary-foreground/85" : "text-muted-foreground",
                    )}
                >
                    {pattern.note}
                </span>
            ) : null}
            {formattedAmount ? <span className="shrink-0 font-mono tabular-nums">{formattedAmount}</span> : null}
            <span className={cn("min-w-0 truncate", isActive ? "text-primary-foreground/80" : "text-muted-foreground")}>
                {pattern.account}
            </span>
        </Button>
    );
}

/** Presentational wrapping group of learned quick-entry chips with a collapsible "More" section. */
export function QuickPatternChips({
    patterns,
    morePatterns = [],
    activePatternId,
    onSelect,
    formatAmount,
    getIcon,
}: QuickPatternChipsProps) {
    const [showMore, setShowMore] = useState<boolean | null>(null);

    if (patterns.length === 0 && morePatterns.length === 0) {
        return null;
    }

    const isMoreExpanded = resolveQuickPatternMoreExpanded(
        showMore,
        morePatterns.some((pattern) => pattern.id === activePatternId),
    );
    const chipProps = { onSelect, formatAmount, getIcon };
    const visiblePatterns = isMoreExpanded ? [...patterns, ...morePatterns] : patterns;

    return (
        <div className="min-w-0 space-y-1.5" role="group" aria-label="Quick add patterns">
            <span className="block text-xs font-medium text-muted-foreground">Quick add</span>
            <div className="flex flex-wrap gap-2">
                {visiblePatterns.map((pattern) => (
                    <QuickPatternChip
                        key={pattern.id}
                        pattern={pattern}
                        isActive={pattern.id === activePatternId}
                        {...chipProps}
                    />
                ))}
                {morePatterns.length > 0 ? (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-expanded={isMoreExpanded}
                        onClick={() => setShowMore(!isMoreExpanded)}
                        className="h-auto min-h-8 rounded-full px-3 py-1.5 text-xs font-medium text-primary"
                    >
                        {isMoreExpanded ? "Less" : `More (${morePatterns.length})`}
                    </Button>
                ) : null}
            </div>
        </div>
    );
}
