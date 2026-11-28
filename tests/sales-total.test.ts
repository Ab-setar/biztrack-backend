import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import pool from "../src/db/database.js";
import app from "../src/app.js";
import {
    createFixtures,
    removeFixtures,
    type Fixtures
} from "./helpers/fixtures.js";

let fixtures: Fixtures;

// Every product made by this file starts with this text
const marker = `money${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
    fixtures = await createFixtures("sales-total");
});

afterAll(async () => {
    // Deleting the sales also deletes their items (ON DELETE CASCADE)
    await pool.query(
        `DELETE FROM sales
         WHERE id IN (
             SELECT sale_id FROM sale_items
             WHERE product_id IN (SELECT id FROM products WHERE name LIKE $1)
         )`,
        [`${marker}%`]
    );
    await pool.query("DELETE FROM products WHERE name LIKE $1", [`${marker}%`]);
    await removeFixtures(fixtures);
});

const addProduct = async (
    label: string,
    price: string,
    stock: number
): Promise<number> => {
    const result = await pool.query(
        `INSERT INTO products (name, price, stock_quantity)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [`${marker} ${label}`, price, stock]
    );

    return result.rows[0].id;
};

const sell = (items: { product_id: number; quantity: number }[]) =>
    request(app)
        .post("/api/sales")
        .set("Authorization", `Bearer ${fixtures.token}`)
        .send({ customer_id: fixtures.customerId, items });

describe("Sale totals", () => {
    it("rejects a sale total that does not fit the database", async () => {
        const productId = await addProduct("expensive", "99999999.99", 5);

        const first = await sell([{ product_id: productId, quantity: 1 }]);

        expect(first.status).toBe(201);
        expect(first.body.data.sale.total_amount).toBe("99999999.99");

        const second = await sell([{ product_id: productId, quantity: 2 }]);

        expect(second.status).toBe(400);
        expect(second.body).toEqual({
            success: false,
            message: "Sale total is too large"
        });

        // The rejected sale left no trace: only the first sale reduced the stock
        const stock = await pool.query(
            "SELECT stock_quantity FROM products WHERE id = $1",
            [productId]
        );

        expect(stock.rows[0].stock_quantity).toBe(4);

        const sales = await pool.query(
            "SELECT COUNT(*)::int AS total FROM sales WHERE customer_id = $1",
            [fixtures.customerId]
        );

        expect(sales.rows[0].total).toBe(1);
    });

    it("adds up several items exactly", async () => {
        const cheap = await addProduct("cheap", "0.10", 10);
        const regular = await addProduct("regular", "19.99", 10);

        const response = await sell([
            { product_id: cheap, quantity: 3 },
            { product_id: regular, quantity: 3 }
        ]);

        // 0.30 + 59.97
        expect(response.status).toBe(201);
        expect(response.body.data.sale.total_amount).toBe("60.27");
    });
});
