const bcrypt = require("bcrypt");
const pool = require("../config/db");

const DEMO_USER = {
    name: "Sweety Demo",
    email: "demo@sweety.local",
    password: "SweetyDemo2026!",
};

const SAMPLE_READINGS = [
    ["2026-12-04", "Morning (fasting)", 96],
    ["2026-12-04", "After breakfast", 142],
    ["2026-12-04", "After lunch", 127],
    ["2026-12-04", "After dinner", 118],
    ["2026-12-05", "Morning (fasting)", 102],
    ["2026-12-05", "After breakfast", 153],
    ["2026-12-05", "After lunch", 131],
    ["2026-12-05", "After dinner", 124],
];

const seedDemoData = async () => {
    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();
        await client.query("BEGIN");
        transactionStarted = true;

        const existingUser = await client.query(
            "SELECT id FROM users WHERE email = $1",
            [DEMO_USER.email]
        );

        let demoUserId;
        let userCreated = false;
        if (existingUser.rows.length > 0) {
            demoUserId = existingUser.rows[0].id;
        } else {
            const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);
            const insertUser = await client.query(
                `INSERT INTO users (name, email, password_hash)
                 VALUES ($1, $2, $3)
                 ON CONFLICT (email) DO NOTHING
                 RETURNING id`,
                [DEMO_USER.name, DEMO_USER.email, passwordHash]
            );

            if (insertUser.rows.length > 0) {
                demoUserId = insertUser.rows[0].id;
                userCreated = true;
            } else {
                const conflictingUser = await client.query(
                    "SELECT id FROM users WHERE email = $1",
                    [DEMO_USER.email]
                );
                if (conflictingUser.rows.length === 0) {
                    throw new Error("Unable to find the demo user after an email conflict.");
                }
                demoUserId = conflictingUser.rows[0].id;
            }
        }

        let readingsCreated = 0;
        for (const [readingDate, timeSlot, value] of SAMPLE_READINGS) {
            const result = await client.query(
                `INSERT INTO readings (user_id, reading_date, time_slot, value)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING`,
                [demoUserId, readingDate, timeSlot, value]
            );
            readingsCreated += result.rowCount;
        }

        await client.query("COMMIT");
        transactionStarted = false;
        console.log(
            `Seed complete for ${DEMO_USER.email}: ` +
            `${userCreated ? "created" : "reused"} demo user; ` +
            `added ${readingsCreated} of ${SAMPLE_READINGS.length} sample readings.`
        );
    } catch (error) {
        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Seed rollback failed:", rollbackError.message);
            }
        }
        console.error("Seed failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (client) {
            client.release();
        }
        await pool.end();
    }
};

seedDemoData().catch((error) => {
    console.error("Seed process failed:", error.message);
    process.exitCode = 1;
});
