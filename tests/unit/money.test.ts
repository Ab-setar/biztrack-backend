import { describe, it, expect } from "vitest";
import {
    MAX_AMOUNT_CENTS,
    formatMoney,
    parseMoney
} from "../../src/utils/money.js";

describe("parseMoney", () => {
    it("turns money text into whole cents", () => {
        expect(parseMoney("0.00")).toBe(0n);
        expect(parseMoney("0.05")).toBe(5n);
        expect(parseMoney("19.99")).toBe(1999n);
        expect(parseMoney("19.5")).toBe(1950n);
        expect(parseMoney("100")).toBe(10000n);
        expect(parseMoney("100.00")).toBe(10000n);
        expect(parseMoney("99999999.99")).toBe(MAX_AMOUNT_CENTS);
    });

    it("rejects text that is not a money amount", () => {
        for (const text of ["", "abc", "-1.00", "1.234", "1,000.00", " 1.00", "1."]) {
            expect(() => parseMoney(text)).toThrow("Not a money amount");
        }
    });
});

describe("formatMoney", () => {
    it("turns cents into money text with 2 decimals", () => {
        expect(formatMoney(0n)).toBe("0.00");
        expect(formatMoney(5n)).toBe("0.05");
        expect(formatMoney(1999n)).toBe("19.99");
        expect(formatMoney(10000n)).toBe("100.00");
        expect(formatMoney(MAX_AMOUNT_CENTS)).toBe("99999999.99");
    });

    it("gives back the same text it was given", () => {
        for (const text of ["0.00", "0.01", "19.99", "123456.70", "99999999.99"]) {
            expect(formatMoney(parseMoney(text))).toBe(text);
        }
    });
});

describe("why money is counted in cents", () => {
    it("floating point sums drift, cents do not", () => {
        let floatSum = 0;
        let cents = 0n;

        for (let index = 0; index < 10; index++) {
            floatSum += 0.1;
            cents += parseMoney("0.10");
        }

        // 0.9999999999999999
        expect(floatSum).not.toBe(1);
        expect(formatMoney(cents)).toBe("1.00");
    });
});
