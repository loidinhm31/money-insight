import { Button, CategoryIcon } from "../atoms";
import { cn, type QuickPattern } from "../../lib";
import { getSuggestedPatternAmount } from "../organisms/transaction-form-helpers";

export interface QuickPatternChipsProps {
    patterns: readonly QuickPattern[];
    activePatternId?: string | null;
    onSelect: (pattern: QuickPattern) => void;
    formatAmount: (amount: number, currency: string) => string;
    getIcon?: (category: string) => string | undefined;
}

/** Presentational horizontal strip of learned quick-entry transaction chips. */
export function QuickPatternChips({
    patterns,
    activePatternId,
    onSelect,
    formatAmount,
    getIcon,
}: QuickPatternChipsProps) {
    if (patterns.length === 0) {
        return null;
    }

    return (
        <div className="min-w-0 space-y-1.5" role="group" aria-label="Quick add patterns">
            <span className="block text-xs font-medium text-muted-foreground">Quick add</span>
            <div className="flex gap-2 overflow-x-auto pb-1">
                {patterns.map((pattern) => {
                    const isActive = pattern.id === activePatternId;
                    const iconName = getIcon?.(pattern.category);
                    const suggestedAmount = getSuggestedPatternAmount(pattern);
                    const formattedAmount = suggestedAmount ? formatAmount(suggestedAmount, pattern.currency) : null;
                    const ariaLabel = [pattern.category, pattern.note, formattedAmount, pattern.account]
                        .filter(Boolean)
                        .join(", ");

                    return (
                        <Button
                            key={pattern.id}
                            type="button"
                            size="sm"
                            variant={isActive ? "default" : "outline"}
                            aria-pressed={isActive}
                            aria-label={`Quick add: ${ariaLabel}`}
                            onClick={() => onSelect(pattern)}
                            className="h-auto min-h-8 shrink-0 gap-1.5 rounded-full px-3 py-1.5 text-xs font-normal"
                        >
                            {iconName ? <CategoryIcon name={iconName} className="shrink-0" /> : null}
                            <span className="font-medium">{pattern.category}</span>
                            {pattern.note ? (
                                <span
                                    className={cn(
                                        "max-w-[10rem] truncate",
                                        isActive ? "text-primary-foreground/85" : "text-muted-foreground",
                                    )}
                                >
                                    {pattern.note}
                                </span>
                            ) : null}
                            {formattedAmount ? <span className="font-mono tabular-nums">{formattedAmount}</span> : null}
                            <span className={cn(isActive ? "text-primary-foreground/80" : "text-muted-foreground")}>
                                {pattern.account}
                            </span>
                        </Button>
                    );
                })}
            </div>
        </div>
    );
}
