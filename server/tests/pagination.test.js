const assert = require("node:assert/strict");
const { test } = require("node:test");
const pool = require("../config/db");
const { listReadings } = require("../controllers/readingsController");

const slotOrder = {
    "Morning (fasting)": 1,
    "After breakfast": 2,
    "After lunch": 3,
    "After dinner": 4,
};

const createReading = (id, reading_date, time_slot, user_id = "1") => ({
    id: String(id),
    user_id,
    reading_date,
    time_slot,
    value: 100 + Number(id),
});

const makeQuery = (records) => async (sql, parameters) => {
    const userId = String(parameters[0]);
    const date = parameters.length > (sql.includes("COUNT(*)") ? 1 : 3)
        ? parameters[1]
        : undefined;
    const matchingRecords = records.filter((reading) =>
        reading.user_id === userId && (!date || reading.reading_date === date)
    );

    if (sql.includes("COUNT(*)")) {
        return { rows: [{ total_records: String(matchingRecords.length) }] };
    }

    const limitIndex = parameters.length - 2;
    const limit = parameters[limitIndex];
    const offset = parameters[limitIndex + 1];
    const rows = matchingRecords
        .sort((left, right) =>
            right.reading_date.localeCompare(left.reading_date) ||
            slotOrder[left.time_slot] - slotOrder[right.time_slot] ||
            (BigInt(right.id) > BigInt(left.id) ? 1 : -1)
        )
        .slice(offset, offset + limit);

    return { rows };
};

const invokeList = async (query, userId = "1") => {
    const response = {
        statusCode: 200,
        body: null,
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };

    await listReadings({ query, user: { id: userId } }, response);
    return response;
};

const withRecords = async (t, records) => {
    const originalQuery = pool.query;
    pool.query = makeQuery(records);
    t.after(() => {
        pool.query = originalQuery;
    });
};

test("first page returns the first records and count metadata", async (t) => {
    const records = Array.from({ length: 25 }, (_, index) =>
        createReading(index + 1, `2026-01-${String(25 - index).padStart(2, "0")}`, "Morning (fasting)")
    );
    await withRecords(t, records);

    const response = await invokeList({ page: "1", limit: "20" });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.readings.map((reading) => reading.id), records.slice(0, 20).map((reading) => reading.id));
    assert.deepEqual(response.body.pagination, {
        currentPage: 1,
        limit: 20,
        totalRecords: 25,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
    });
});

test("second page returns the next records without duplicates", async (t) => {
    const records = Array.from({ length: 25 }, (_, index) =>
        createReading(index + 1, `2026-01-${String(25 - index).padStart(2, "0")}`, "Morning (fasting)")
    );
    await withRecords(t, records);

    const firstPage = await invokeList({ page: "1", limit: "20" });
    const secondPage = await invokeList({ page: "2", limit: "20" });
    const firstIds = firstPage.body.readings.map((reading) => reading.id);
    const secondIds = secondPage.body.readings.map((reading) => reading.id);

    assert.equal(secondIds.length, 5);
    assert.equal(secondIds.some((id) => firstIds.includes(id)), false);
    assert.deepEqual(secondIds, records.slice(20).map((reading) => reading.id));
});

test("last page returns only the remaining records", async (t) => {
    await withRecords(t, Array.from({ length: 45 }, (_, index) =>
        createReading(index + 1, `2026-01-${String(31 - (index % 31)).padStart(2, "0")}`, "Morning (fasting)")
    ));

    const response = await invokeList({ page: "3", limit: "20" });

    assert.equal(response.body.readings.length, 5);
    assert.equal(response.body.pagination.hasNextPage, false);
    assert.equal(response.body.pagination.hasPreviousPage, true);
});

test("empty datasets return no readings and zero total pages", async (t) => {
    await withRecords(t, []);

    const response = await invokeList({});

    assert.deepEqual(response.body.readings, []);
    assert.equal(response.body.pagination.totalRecords, 0);
    assert.equal(response.body.pagination.totalPages, 0);
});

test("invalid page values are rejected before querying", async (t) => {
    let queryCount = 0;
    const originalQuery = pool.query;
    pool.query = async () => {
        queryCount += 1;
        return { rows: [] };
    };
    t.after(() => {
        pool.query = originalQuery;
    });

    for (const page of ["0", "-1", "1.5", "1e2", "abc", "", ["1", "2"]]) {
        const response = await invokeList({ page });
        assert.equal(response.statusCode, 400, `page=${String(page)}`);
    }
    assert.equal(queryCount, 0);
});

test("invalid limit values are rejected before querying", async (t) => {
    let queryCount = 0;
    const originalQuery = pool.query;
    pool.query = async () => {
        queryCount += 1;
        return { rows: [] };
    };
    t.after(() => {
        pool.query = originalQuery;
    });

    for (const limit of ["0", "-1", "1.5", "abc", ""]) {
        const response = await invokeList({ limit });
        assert.equal(response.statusCode, 400, `limit=${limit}`);
    }
    assert.equal(queryCount, 0);
});

test("limits above the maximum are rejected", async (t) => {
    await withRecords(t, []);

    const response = await invokeList({ limit: "101" });

    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /cannot exceed 100/);
});

test("default pagination and total page calculations are correct", async (t) => {
    await withRecords(t, Array.from({ length: 21 }, (_, index) =>
        createReading(index + 1, `2026-02-${String(index + 1).padStart(2, "0")}`, "Morning (fasting)")
    ));

    const response = await invokeList({});

    assert.equal(response.body.pagination.currentPage, 1);
    assert.equal(response.body.pagination.limit, 20);
    assert.equal(response.body.pagination.totalRecords, 21);
    assert.equal(response.body.pagination.totalPages, 2);
});

test("pagination is restricted to the authenticated user's readings", async (t) => {
    await withRecords(t, [
        createReading(1, "2026-02-02", "Morning (fasting)", "1"),
        createReading(2, "2026-02-01", "Morning (fasting)", "2"),
    ]);

    const response = await invokeList({}, "1");

    assert.deepEqual(response.body.readings.map((reading) => reading.id), ["1"]);
    assert.equal(response.body.pagination.totalRecords, 1);
});

test("ordering is deterministic across pages, including equal dates", async (t) => {
    const records = [
        createReading(1, "2026-02-02", "After breakfast"),
        createReading(2, "2026-02-02", "Morning (fasting)"),
        createReading(3, "2026-02-02", "Morning (fasting)"),
        createReading(4, "2026-02-01", "After dinner"),
    ];
    await withRecords(t, records);

    const firstPage = await invokeList({ page: "1", limit: "2" });
    const secondPage = await invokeList({ page: "2", limit: "2" });

    assert.deepEqual(
        [...firstPage.body.readings, ...secondPage.body.readings].map((reading) => reading.id),
        ["3", "2", "1", "4"]
    );
});
