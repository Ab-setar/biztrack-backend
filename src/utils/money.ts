// Money is handled as whole cents in BigInt, so there is no floating-point error.
// 1999n means 19.99.

// The largest amount a numeric(10,2) column holds: 99,999,999.99
export const MAX_AMOUNT_CENTS = 9_999_999_999n;

// "19.99" (as PostgreSQL returns a numeric(10,2) value) becomes 1999n
export const parseMoney = (text: string): bigint => {
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);

    if (!match) {
        throw new Error(`Not a money amount: ${text}`);
    }

    const whole = BigInt(match[1]);
    const cents = BigInt((match[2] ?? "").padEnd(2, "0"));

    return whole * 100n + cents;
};

// 1999n becomes "19.99"
export const formatMoney = (cents: bigint): string => {
    const whole = cents / 100n;
    const fraction = (cents % 100n).toString().padStart(2, "0");

    return `${whole}.${fraction}`;
};
