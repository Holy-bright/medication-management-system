import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AuthUser } from "../auth/jwt.strategy.js";
import { isUniqueViolation } from "../common/prisma-errors.js";
import { patientVisibility } from "../common/patient-visibility.js";
import { isRealDate } from "../common/dates.js";
import { RecordDoseDto } from "./dto/record-dose.dto.js";
import { appliesOn, buildSchedule, summarize } from "./schedule.js";
import {
  SLOT_ORDER,
  SLOT_WINDOWS,
  formatLocalTime,
  getLocalDateAndHour,
  getSlotState,
  type SlotName,
} from "./slot-window.js";

const MAX_PATIENTS = 200;

const SLOT_LABEL: Record<SlotName, string> = {
  MORNING: "morning",
  AFTERNOON: "afternoon",
  EVENING: "evening",
};

@Injectable()
export class DosesService {
  constructor(private prisma: PrismaService) {}

  private resolveDate(date: string | undefined, now: Date): string {
    if (date === undefined || date === "") return getLocalDateAndHour(now).date;
    if (!isRealDate(date)) {
      throw new BadRequestException("date must be a real calendar date like 2026-12-05");
    }
    return date;
  }

  // Loads patients with the prescriptions that could apply on the date,
  // together with the dose records for that date only.
  private async loadSchedule(where: object, date: string, now: Date) {
    const patients = await this.prisma.patient.findMany({
      where: { ...where, prescriptions: { some: { startDate: { lte: date } } } },
      include: {
        prescriptions: {
          where: { startDate: { lte: date } },
          orderBy: { medicationName: "asc" },
          include: {
            doseRecords: {
              where: { date },
              include: { recordedBy: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: [{ ward: "asc" }, { bed: "asc" }],
      take: MAX_PATIENTS,
    });

    return buildSchedule(patients, date, now);
  }

  async schedule(user: AuthUser, date?: string) {
    const now = new Date();
    const target = this.resolveDate(date, now);
    const patients = await this.loadSchedule(patientVisibility(user), target, now);
    return { date: target, summary: summarize(patients), patients };
  }

  // The missed dose alerts board for charge nurses.
  async missedAlerts(date?: string) {
    const now = new Date();
    const target = this.resolveDate(date, now);
    const schedule = await this.loadSchedule({}, target, now);

    const alerts = schedule.flatMap(({ patient, doses }) =>
      doses.filter((dose) => dose.state === "MISSED").map((dose) => ({ patient, ...dose })),
    );

    return { date: target, total: alerts.length, alerts };
  }

  async record(user: AuthUser, dto: RecordDoseDto) {
    const now = new Date();
    const today = getLocalDateAndHour(now).date;

    const prescription = await this.prisma.prescription.findFirst({
      where: { id: dto.prescriptionId, patient: patientVisibility(user) },
      include: { doseRecords: { where: { date: today }, select: { slot: true } } },
    });
    // A prescription for a patient the nurse does not look after looks like a missing one.
    if (!prescription) {
      throw new NotFoundException(`Prescription ${dto.prescriptionId} not found`);
    }

    if (!appliesOn(prescription, today)) {
      throw new BadRequestException(`${prescription.medicationName} is not active today`);
    }
    if (!prescription.slots.includes(dto.slot)) {
      throw new BadRequestException(
        `${prescription.medicationName} is not scheduled for the ${SLOT_LABEL[dto.slot]} slot`,
      );
    }

    const givenSlots = new Set<string>(prescription.doseRecords.map((item) => item.slot));
    if (givenSlots.has(dto.slot)) {
      await this.throwAlreadyGiven(prescription.id, today, dto.slot);
    }

    const state = getSlotState({ slot: dto.slot, date: today, administered: false, now });
    if (state === "PENDING") {
      throw new ConflictException(
        `Too early. The ${SLOT_LABEL[dto.slot]} dose opens at ${String(SLOT_WINDOWS[dto.slot].startHour).padStart(2, "0")}:00`,
      );
    }

    // An earlier slot with no record is a skipped dose. Warn, but do not block.
    const warnings: string[] = [];
    for (const slot of SLOT_ORDER.slice(0, SLOT_ORDER.indexOf(dto.slot))) {
      if (!prescription.slots.includes(slot) || givenSlots.has(slot)) continue;
      const earlier = getSlotState({ slot, date: today, administered: false, now });
      if (earlier === "MISSED") {
        warnings.push(
          `The ${SLOT_LABEL[slot]} dose of ${prescription.medicationName} was not recorded`,
        );
      }
    }

    try {
      const record = await this.prisma.doseRecord.create({
        data: {
          prescriptionId: prescription.id,
          date: today,
          slot: dto.slot,
          note: dto.note?.trim() || undefined,
          recordedById: user.userId,
        },
        include: { recordedBy: { select: { name: true } } },
      });
      return { record, late: state === "MISSED", warnings };
    } catch (error) {
      // Two nurses tapped at the same moment. The unique key let only one through.
      if (isUniqueViolation(error)) {
        await this.throwAlreadyGiven(prescription.id, today, dto.slot);
      }
      throw error;
    }
  }

  private async throwAlreadyGiven(
    prescriptionId: number,
    date: string,
    slot: SlotName,
  ): Promise<never> {
    const existing = await this.prisma.doseRecord.findUnique({
      where: { prescriptionId_date_slot: { prescriptionId, date, slot } },
      include: { recordedBy: { select: { name: true } } },
    });

    if (!existing) throw new ConflictException("This dose was already given");

    throw new ConflictException(
      `This dose was already given at ${formatLocalTime(existing.recordedAt)} by ${existing.recordedBy.name}`,
    );
  }
}
