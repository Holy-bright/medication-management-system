export const SLOTS = [
  { key: "MORNING", label: "Morning", window: "06:00 to 12:00", opensAt: "06:00" },
  { key: "AFTERNOON", label: "Afternoon", window: "12:00 to 18:00", opensAt: "12:00" },
  { key: "EVENING", label: "Evening", window: "18:00 to 24:00", opensAt: "18:00" },
];

export const SLOT_LABEL = Object.fromEntries(SLOTS.map((slot) => [slot.key, slot.label]));

export const STATES = ["ADMINISTERED", "DUE", "PENDING", "MISSED"];

export const STATE_LABEL = {
  ADMINISTERED: "Given",
  DUE: "Due now",
  PENDING: "Pending",
  MISSED: "Missed",
};
