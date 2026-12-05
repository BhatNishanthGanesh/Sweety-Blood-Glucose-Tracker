import {
  TIME_SLOTS,
  MIN_GLUCOSE_VALUE,
  MAX_GLUCOSE_VALUE,
  MAX_READINGS_PER_DAY,
  getLocalDate,
  duplicateMessage,
} from "../constants/readings";

export const validateReading = (formData, readings, editingId) => {
  if (!formData.reading_date) {
    return "Please select a date.";
  }
  if (!TIME_SLOTS.includes(formData.time_slot)) {
    return "Please select a valid time slot.";
  }
  if (formData.value === "") {
    return "Please enter a glucose value.";
  }
  if (
    !/^\d+$/.test(formData.value) ||
    Number(formData.value) < MIN_GLUCOSE_VALUE ||
    Number(formData.value) > MAX_GLUCOSE_VALUE
  ) {
    return "Value must be between 40 and 600 mg/dl.";
  }
  if (formData.reading_date > getLocalDate()) {
    return "Date cannot be in the future.";
  }

  const sameDayReadings = readings.filter(
    (reading) =>
      reading.reading_date === formData.reading_date &&
      String(reading.id) !== String(editingId)
  );

  if (sameDayReadings.length >= MAX_READINGS_PER_DAY) {
    return "You can add only 4 readings per day.";
  }
  if (sameDayReadings.some((reading) => reading.time_slot === formData.time_slot)) {
    return duplicateMessage(formData.time_slot);
  }

  return "";
};
