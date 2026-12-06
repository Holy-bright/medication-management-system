import { describe, expect, it } from "vitest";
import {
  appliesOn,
  buildSchedule,
  summarize,
  type SchedulePatient,
  type SchedulePrescription,
} from "./schedule.js";

// Nairobi is UTC+3. 11:00Z is 14:00 in Nairobi, so the morning window has closed
// and the afternoon window is open.
const NOW = new Date("2026-12-02T11:00:00Z");
const DATE = "2026-12-02";

function prescription(overrides: Partial<SchedulePrescription> = {}): SchedulePrescription {
  return {
    id: 1,
    medicationName: "Metformin",
    dosage: "500 mg",
    instructions: null,
    slots: ["MORNING", "AFTERNOON", "EVENING"],
    startDate: "2026-12-01",
    endDate: null,
    active: true,
    doseRecords: [],
    ...overrides,
  };
}

function patient(prescriptions: SchedulePrescription[]): SchedulePatient {
  return { id: 7, name: "Grace Wanjiru", recordNumber: "MRN-1001", ward: "Ward A", bed: "A1", prescriptions };
}

describe("appliesOn", () => {
  it("applies to an open ended active prescription after its start", () => {
    expect(appliesOn({ startDate: "2026-12-01", endDate: null, active: true }, DATE)).toBe(true);
  });

  it("does not apply before the start date", () => {
    expect(appliesOn({ startDate: "2026-12-03", endDate: null, active: true }, DATE)).toBe(false);
  });

  it("applies through the end date of a course", () => {
    expect(appliesOn({ startDate: "2026-12-01", endDate: "2026-12-02", active: true }, DATE)).toBe(true);
    expect(appliesOn({ startDate: "2026-12-01", endDate: "2026-12-01", active: true }, DATE)).toBe(false);
  });

  it("stops giving doses from the day a prescription is stopped", () => {
    const stopped = { startDate: "2026-12-01", endDate: "2026-12-02", active: false };
    expect(appliesOn(stopped, "2026-12-01")).toBe(true);
    expect(appliesOn(stopped, "2026-12-02")).toBe(false);
  });
});

describe("buildSchedule", () => {
  it("creates one row per scheduled slot and sets the state by time", () => {
    const [entry] = buildSchedule([patient([prescription()])], DATE, NOW);
    expect(entry.doses.map((dose) => [dose.slot, dose.state])).toEqual([
      ["MORNING", "MISSED"],
      ["AFTERNOON", "DUE"],
      ["EVENING", "PENDING"],
    ]);
  });

  it("marks a slot ADMINISTERED when a record exists", () => {
    const withRecord = prescription({
      doseRecords: [
        {
          slot: "MORNING",
          date: DATE,
          recordedAt: new Date("2026-12-02T05:15:00Z"),
          note: null,
          recordedBy: { name: "Amina Otieno" },
        },
      ],
    });
    const [entry] = buildSchedule([patient([withRecord])], DATE, NOW);
    const morning = entry.doses[0];
    expect(morning.state).toBe("ADMINISTERED");
    expect(morning.recordedBy).toBe("Amina Otieno");
  });

  it("ignores a record from another date", () => {
    const oldRecord = prescription({
      doseRecords: [
        {
          slot: "MORNING",
          date: "2026-12-01",
          recordedAt: new Date("2026-12-01T05:15:00Z"),
          note: null,
          recordedBy: { name: "Amina Otieno" },
        },
      ],
    });
    const [entry] = buildSchedule([patient([oldRecord])], DATE, NOW);
    expect(entry.doses[0].state).toBe("MISSED");
  });

  it("lists only the slots a prescription uses", () => {
    const [entry] = buildSchedule([patient([prescription({ slots: ["EVENING"] })])], DATE, NOW);
    expect(entry.doses).toHaveLength(1);
    expect(entry.doses[0].slot).toBe("EVENING");
  });

  it("orders doses by slot and then by medicine name", () => {
    const patients = [
      patient([
        prescription({ id: 1, medicationName: "Zinc", slots: ["MORNING"] }),
        prescription({ id: 2, medicationName: "Aspirin", slots: ["MORNING", "EVENING"] }),
      ]),
    ];
    const [entry] = buildSchedule(patients, DATE, NOW);
    expect(entry.doses.map((dose) => `${dose.slot}:${dose.medicationName}`)).toEqual([
      "MORNING:Aspirin",
      "MORNING:Zinc",
      "EVENING:Aspirin",
    ]);
  });

  it("leaves out patients with no doses on the date", () => {
    const stopped = prescription({ active: false, endDate: DATE });
    expect(buildSchedule([patient([stopped])], DATE, NOW)).toEqual([]);
  });
});

describe("summarize", () => {
  it("counts doses by state", () => {
    const schedule = buildSchedule([patient([prescription()])], DATE, NOW);
    expect(summarize(schedule)).toEqual({
      total: 3,
      administered: 0,
      due: 1,
      pending: 1,
      missed: 1,
    });
  });

  it("returns zeros for an empty schedule", () => {
    expect(summarize([])).toEqual({ total: 0, administered: 0, due: 0, pending: 0, missed: 0 });
  });
});
