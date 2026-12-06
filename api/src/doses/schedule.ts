import {
  SLOT_ORDER,
  getSlotState,
  type SlotName,
  type SlotState,
} from "./slot-window.js";

export interface ScheduleDoseRecord {
  slot: SlotName;
  date: string;
  recordedAt: Date;
  note: string | null;
  recordedBy: { name: string };
}

export interface SchedulePrescription {
  id: number;
  medicationName: string;
  dosage: string;
  instructions: string | null;
  slots: SlotName[];
  startDate: string;
  endDate: string | null;
  active: boolean;
  doseRecords: ScheduleDoseRecord[];
}

export interface SchedulePatient {
  id: number;
  name: string;
  recordNumber: string;
  ward: string;
  bed: string;
  prescriptions: SchedulePrescription[];
}

export interface DoseRow {
  prescriptionId: number;
  medicationName: string;
  dosage: string;
  instructions: string | null;
  slot: SlotName;
  state: SlotState;
  recordedAt: string | null;
  recordedBy: string | null;
  note: string | null;
}

export interface PatientSchedule {
  patient: { id: number; name: string; recordNumber: string; ward: string; bed: string };
  doses: DoseRow[];
}

export interface ScheduleSummary {
  total: number;
  administered: number;
  due: number;
  pending: number;
  missed: number;
}

/**
 * Whether a prescription gives doses on a date.
 * A course with an end date runs through that day.
 * A stopped prescription gives no doses from the day it was stopped.
 */
export function appliesOn(
  prescription: Pick<SchedulePrescription, "startDate" | "endDate" | "active">,
  date: string,
): boolean {
  if (prescription.startDate > date) return false;
  if (prescription.endDate) {
    return prescription.active ? date <= prescription.endDate : date < prescription.endDate;
  }
  return prescription.active;
}

/**
 * Turns patients and their prescriptions into a dose list for one date.
 * A pure function: the caller passes in the date and the time.
 */
export function buildSchedule(
  patients: SchedulePatient[],
  date: string,
  now: Date,
  timeZone?: string,
): PatientSchedule[] {
  const result: PatientSchedule[] = [];

  for (const patient of patients) {
    const doses: DoseRow[] = [];

    for (const prescription of patient.prescriptions) {
      if (!appliesOn(prescription, date)) continue;

      for (const slot of SLOT_ORDER) {
        if (!prescription.slots.includes(slot)) continue;

        const record = prescription.doseRecords.find(
          (item) => item.slot === slot && item.date === date,
        );

        doses.push({
          prescriptionId: prescription.id,
          medicationName: prescription.medicationName,
          dosage: prescription.dosage,
          instructions: prescription.instructions,
          slot,
          state: getSlotState({ slot, date, administered: Boolean(record), now, timeZone }),
          recordedAt: record ? record.recordedAt.toISOString() : null,
          recordedBy: record ? record.recordedBy.name : null,
          note: record ? record.note : null,
        });
      }
    }

    if (doses.length === 0) continue;

    doses.sort(
      (a, b) =>
        SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot) ||
        a.medicationName.localeCompare(b.medicationName),
    );

    result.push({
      patient: {
        id: patient.id,
        name: patient.name,
        recordNumber: patient.recordNumber,
        ward: patient.ward,
        bed: patient.bed,
      },
      doses,
    });
  }

  return result;
}

export function summarize(schedule: PatientSchedule[]): ScheduleSummary {
  const summary: ScheduleSummary = { total: 0, administered: 0, due: 0, pending: 0, missed: 0 };

  for (const entry of schedule) {
    for (const dose of entry.doses) {
      summary.total += 1;
      if (dose.state === "ADMINISTERED") summary.administered += 1;
      else if (dose.state === "DUE") summary.due += 1;
      else if (dose.state === "PENDING") summary.pending += 1;
      else summary.missed += 1;
    }
  }

  return summary;
}
