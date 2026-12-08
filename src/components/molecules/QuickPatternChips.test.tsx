import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { QuickPattern } from "../../lib";
import { QuickPatternChips } from "./QuickPatternChips";

const basePatterns: QuickPattern[] = [
    {
        id: "expense|Food|Cash|VND|morning coffee",
        isExpense: true,
        category: "Food",
        account: "Cash",
        currency: "VND",
        note: "Morning Coffee",
        suggestedAmount: 45000,
        occurrenceCount: 4,
        score: 3.5,
        lastUsedDate: "2026-12-03",
    },
    {
        id: "expense|Transport|Card|VND|",
        isExpense: true,
        category: "Transport",
        account: "Card",
        currency: "VND",
        occurrenceCount: 2,
        score: 1.8,
        lastUsedDate: "2026-12-02",
    },
];

const formatAmount = (amount: number, currency: string) => `${currency} ${amount.toLocaleString("en-US")}`;

describe("QuickPatternChips", () => {
    it("renders nothing when patterns is empty", () => {
        const markup = renderToStaticMarkup(
            <QuickPatternChips patterns={[]} onSelect={() => undefined} formatAmount={formatAmount} />,
        );

        expect(markup).toBe("");
    });

    it("renders chips with category, optional note, optional formatted amount, account, and category icon", () => {
        const markup = renderToStaticMarkup(
            <QuickPatternChips
                patterns={basePatterns}
                onSelect={() => undefined}
                formatAmount={formatAmount}
                getIcon={(category) => (category === "Food" ? "coffee" : undefined)}
            />,
        );

        expect(markup).toContain("Quick add");
        expect(markup).toContain("min-w-0");
        expect(markup).toContain("flex-wrap");
        expect(markup).toContain("max-w-full");
        expect(markup).toContain("overflow-hidden");
        expect(markup).toContain("max-w-[8rem] truncate");
        expect(markup).toContain("truncate");
        expect(markup).not.toContain("overflow-x-auto");
        expect(markup).toContain("Food");
        expect(markup).toContain("Morning Coffee");
        expect(markup).toContain("VND 45,000");
        expect(markup).toContain("Cash");
        expect(markup).toContain("Transport");
        expect(markup).toContain("Card");
        expect(markup.match(/<svg/g) ?? []).toHaveLength(1);
    });

    it("sets min-w-0 on root and renders no svg when getIcon resolves undefined", () => {
        const markup = renderToStaticMarkup(
            <QuickPatternChips
                patterns={basePatterns}
                onSelect={() => undefined}
                formatAmount={formatAmount}
                getIcon={() => undefined}
            />,
        );

        expect(markup).toMatch(/^<div class="[^"]*\bmin-w-0\b/);
        expect(markup).not.toContain("<svg");
    });

    it("sets type=button, aria-label, and aria-pressed=true only on the active chip", () => {
        const markup = renderToStaticMarkup(
            <QuickPatternChips
                patterns={basePatterns}
                activePatternId={basePatterns[0].id}
                onSelect={() => undefined}
                formatAmount={formatAmount}
            />,
        );

        const typeButtonMatches = markup.match(/type="button"/g) ?? [];
        expect(typeButtonMatches).toHaveLength(2);
        expect(markup).not.toContain('type="submit"');

        const pressedTrueMatches = markup.match(/aria-pressed="true"/g) ?? [];
        const pressedFalseMatches = markup.match(/aria-pressed="false"/g) ?? [];
        expect(pressedTrueMatches).toHaveLength(1);
        expect(pressedFalseMatches).toHaveLength(1);

        expect(markup).toContain('aria-label="Quick add: Food, Morning Coffee, VND 45,000, Cash"');
        expect(markup).toContain('aria-label="Quick add: Transport, Card"');
    });

    it("contains no dark: classes for Shadow DOM safety", () => {
        const markup = renderToStaticMarkup(
            <QuickPatternChips
                patterns={basePatterns}
                activePatternId={basePatterns[1].id}
                onSelect={() => undefined}
                formatAmount={formatAmount}
            />,
        );

        expect(markup).not.toContain("dark:");
    });

    it("collapses More patterns behind a toggle and does not render them until expanded", () => {
        const [primary, extra] = basePatterns;
        const markup = renderToStaticMarkup(
            <QuickPatternChips
                patterns={[primary]}
                morePatterns={[extra]}
                onSelect={() => undefined}
                formatAmount={formatAmount}
            />,
        );

        expect(markup).toContain("Food");
        expect(markup).toContain("More (1)");
        expect(markup).toContain('aria-expanded="false"');
        expect(markup).not.toContain("Transport");
    });

    it("expands More when the active pattern lives there", () => {
        const [primary, extra] = basePatterns;
        const markup = renderToStaticMarkup(
            <QuickPatternChips
                patterns={[primary]}
                morePatterns={[extra]}
                activePatternId={extra.id}
                onSelect={() => undefined}
                formatAmount={formatAmount}
            />,
        );

        expect(markup).toContain("Transport");
        expect(markup).toContain("Less");
        expect(markup).toContain('aria-expanded="true"');
    });
});
