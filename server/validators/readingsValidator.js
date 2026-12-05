const TIME_SLOTS = [
    "Morning (fasting)",
    "After breakfast",
    "After lunch",
    "After dinner",
];

const isValidDate = (value) => {
    const match = typeof value === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
        return false;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth[month - 1];
};

const duplicateMessage = (slot) =>
    `You already have ${slot === TIME_SLOTS[0] ? "a" : "an"} ${slot} reading for this date.`;

const validateReading = ({ reading_date, time_slot, value } = {}) => {
    if (!reading_date) {
        return "Please select a date.";
    }
    if (!isValidDate(reading_date)) {
        return "Please enter a valid date.";
    }
    if (!TIME_SLOTS.includes(time_slot)) {
        return "Please select a valid time slot.";
    }
    if (
        value === undefined ||
        value === null ||
        (typeof value === "string" && value.trim() === "")
    ) {
        return "Please enter a glucose value.";
    }

    const isWholeNumber =
        (typeof value === "number" && Number.isInteger(value)) ||
        (typeof value === "string" && /^\d+$/.test(value));

    if (!isWholeNumber || Number(value) < 40 || Number(value) > 600) {
        return "Value must be between 40 and 600 mg/dl.";
    }

    return null;
};

const getTimezoneOffset = (req) => {
    const offset = Number(req.get("X-Timezone-Offset"));
    return Number.isInteger(offset) && Math.abs(offset) <= 840 ? offset : 0;
};

const isFutureDate = async (client, readingDate, timezoneOffset) => {
    const result = await client.query(
        `SELECT $1::date >
            ((CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - ($2::int * INTERVAL '1 minute'))::date
            AS is_future`,
        [readingDate, timezoneOffset]
    );
    return result.rows[0].is_future;
};

const validateDailyReading = async (client, userId, readingDate, timeSlot, excludedId = null) => {
    const excludedCondition = excludedId === null ? "" : " AND id <> $3";
    const parameters = excludedId === null
        ? [userId, readingDate]
        : [userId, readingDate, excludedId];
    const countResult = await client.query(
        `SELECT COUNT(*)::int AS count
         FROM readings
         WHERE user_id = $1 AND reading_date = $2${excludedCondition}`,
        parameters
    );

    if (countResult.rows[0].count >= 4) {
        return "You can add only 4 readings per day.";
    }

    const excludedSlotCondition = excludedId === null ? "" : " AND id <> $4";
    const slotParameters = excludedId === null
        ? [userId, readingDate, timeSlot]
        : [userId, readingDate, timeSlot, excludedId];
    const duplicateResult = await client.query(
        `SELECT 1 FROM readings
         WHERE user_id = $1 AND reading_date = $2 AND time_slot = $3${excludedSlotCondition}`,
        slotParameters
    );

    return duplicateResult.rows.length > 0 ? duplicateMessage(timeSlot) : null;
};

module.exports = {
    isValidDate,
    validateReading,
    validateDailyReading,
    isFutureDate,
    getTimezoneOffset,
    duplicateMessage,
};
