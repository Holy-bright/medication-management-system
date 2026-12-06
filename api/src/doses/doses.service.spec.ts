import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { DosesService } from "./doses.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";

const NURSE = { userId: 5, role: "NURSE" };
const ADMIN = { userId: 1, role: "ADMIN" };

function makePrescription(overrides: Record<string, unknown> = {}) {
  return {
    id: 10,
    patientId: 1,
    medicationName: "Metformin",
    dosage: "500 mg",
    instructions: null,
    slots: ["MORNING", "AFTERNOON", "EVENING"],
    startDate: "2026-12-01",
    endDate: null,
    active: true,
    doseRecords: [] as { slot: string }[],
    ...overrides,
  };
}

describe("DosesService", () => {
  const prisma = {
    prescription: { findFirst: vi.fn() },
    doseRecord: { create: vi.fn(), findUnique: vi.fn() },
    patient: { findMany: vi.fn() },
  };
  const service = new DosesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    // 05:00 UTC is 08:00 in Nairobi on 2026-12-02. The morning window is open.
    vi.setSystemTime(new Date("2026-12-02T05:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("record", () => {
    it("records a due dose for today and returns no warnings", async () => {
      prisma.prescription.findFirst.mockResolvedValue(makePrescription());
      prisma.doseRecord.create.mockResolvedValue({ id: 1, slot: "MORNING", recordedBy: { name: "Amina" } });

      const result = await service.record(NURSE, { prescriptionId: 10, slot: "MORNING" });

      expect(prisma.doseRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            prescriptionId: 10,
            date: "2026-12-02",
            slot: "MORNING",
            recordedById: 5,
          }),
        }),
      );
      expect(result.late).toBe(false);
      expect(result.warnings).toEqual([]);
    });

    it("limits a nurse to patients assigned to them", async () => {
      prisma.prescription.findFirst.mockResolvedValue(null);

      await expect(service.record(NURSE, { prescriptionId: 10, slot: "MORNING" })).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.prescription.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 10, patient: { nurses: { some: { id: 5 } } } },
        }),
      );
      expect(prisma.doseRecord.create).not.toHaveBeenCalled();
    });

    it("lets an admin record for any patient", async () => {
      prisma.prescription.findFirst.mockResolvedValue(makePrescription());
      prisma.doseRecord.create.mockResolvedValue({ id: 1 });

      await service.record(ADMIN, { prescriptionId: 10, slot: "MORNING" });

      expect(prisma.prescription.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 10, patient: {} } }),
      );
    });

    it("rejects a dose that was already given and names who gave it", async () => {
      prisma.prescription.findFirst.mockResolvedValue(
        makePrescription({ doseRecords: [{ slot: "MORNING" }] }),
      );
      prisma.doseRecord.findUnique.mockResolvedValue({
        recordedAt: new Date("2026-12-02T04:30:00Z"),
        recordedBy: { name: "Brian Mwangi" },
      });

      await expect(service.record(NURSE, { prescriptionId: 10, slot: "MORNING" })).rejects.toThrow(
        /already given at 07:30 by Brian Mwangi/,
      );
      expect(prisma.doseRecord.create).not.toHaveBeenCalled();
    });

    it("turns a unique key clash from a simultaneous tap into a 409", async () => {
      prisma.prescription.findFirst.mockResolvedValue(makePrescription());
      prisma.doseRecord.create.mockRejectedValue({ code: "P2002" });
      prisma.doseRecord.findUnique.mockResolvedValue({
        recordedAt: new Date("2026-12-02T05:00:00Z"),
        recordedBy: { name: "Brian Mwangi" },
      });

      await expect(service.record(NURSE, { prescriptionId: 10, slot: "MORNING" })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it("rejects a dose before its window opens", async () => {
      prisma.prescription.findFirst.mockResolvedValue(makePrescription());

      await expect(service.record(NURSE, { prescriptionId: 10, slot: "EVENING" })).rejects.toThrow(
        /Too early. The evening dose opens at 18:00/,
      );
      expect(prisma.doseRecord.create).not.toHaveBeenCalled();
    });

    it("rejects a slot the prescription does not use", async () => {
      prisma.prescription.findFirst.mockResolvedValue(makePrescription({ slots: ["EVENING"] }));

      await expect(service.record(NURSE, { prescriptionId: 10, slot: "MORNING" })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it("rejects a prescription that is not active today", async () => {
      prisma.prescription.findFirst.mockResolvedValue(
        makePrescription({ active: false, endDate: "2026-12-02" }),
      );

      await expect(service.record(NURSE, { prescriptionId: 10, slot: "MORNING" })).rejects.toThrow(
        /not active today/,
      );
    });

    it("warns about an earlier dose that was skipped", async () => {
      // 11:00 UTC is 14:00 in Nairobi. The morning window has closed with no record.
      vi.setSystemTime(new Date("2026-12-02T11:00:00Z"));
      prisma.prescription.findFirst.mockResolvedValue(makePrescription());
      prisma.doseRecord.create.mockResolvedValue({ id: 2 });

      const result = await service.record(NURSE, { prescriptionId: 10, slot: "AFTERNOON" });

      expect(result.warnings).toEqual(["The morning dose of Metformin was not recorded"]);
      expect(result.late).toBe(false);
    });

    it("flags a dose given after its window as late", async () => {
      vi.setSystemTime(new Date("2026-12-02T11:00:00Z"));
      prisma.prescription.findFirst.mockResolvedValue(makePrescription());
      prisma.doseRecord.create.mockResolvedValue({ id: 3 });

      const result = await service.record(NURSE, { prescriptionId: 10, slot: "MORNING" });

      expect(result.late).toBe(true);
    });
  });

  describe("schedule and alerts", () => {
    const patientRow = {
      id: 1,
      name: "Grace Wanjiru",
      recordNumber: "MRN-1001",
      ward: "Ward A",
      bed: "A1",
      prescriptions: [makePrescription({ slots: ["MORNING", "EVENING"] })],
    };

    it("rejects a date that does not exist", async () => {
      await expect(service.schedule(NURSE, "2026-13-45")).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.patient.findMany).not.toHaveBeenCalled();
    });

    it("filters the schedule to the nurse's patients and defaults to today", async () => {
      prisma.patient.findMany.mockResolvedValue([patientRow]);

      const result = await service.schedule(NURSE);

      expect(result.date).toBe("2026-12-02");
      expect(result.summary).toMatchObject({ total: 2, due: 1, pending: 1 });
      expect(prisma.patient.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ nurses: { some: { id: 5 } } }),
        }),
      );
    });

    it("lists only missed doses on the alerts board", async () => {
      // 11:00 UTC is 14:00 in Nairobi. The morning dose is missed, the evening dose is pending.
      vi.setSystemTime(new Date("2026-12-02T11:00:00Z"));
      prisma.patient.findMany.mockResolvedValue([patientRow]);

      const result = await service.missedAlerts();

      expect(result.total).toBe(1);
      expect(result.alerts[0]).toMatchObject({
        slot: "MORNING",
        state: "MISSED",
        patient: { name: "Grace Wanjiru", ward: "Ward A", bed: "A1" },
      });
    });
  });
});
