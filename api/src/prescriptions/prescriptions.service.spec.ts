import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { PrescriptionsService } from "./prescriptions.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";

describe("PrescriptionsService", () => {
  const prisma = {
    patient: { findUnique: vi.fn() },
    prescription: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  const service = new PrescriptionsService(prisma as unknown as PrismaService);
  const dto = { medicationName: "  Ibuprofen ", dosage: "200 mg", slots: ["MORNING" as const] };

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.patient.findUnique.mockResolvedValue({ id: 1, name: "Grace Wanjiru" });
    prisma.prescription.findFirst.mockResolvedValue(null);
    prisma.prescription.create.mockResolvedValue({ id: 1 });
  });

  it("creates a prescription with trimmed text", async () => {
    await service.create(1, { ...dto, startDate: "2026-12-02" });

    expect(prisma.prescription.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        patientId: 1,
        medicationName: "Ibuprofen",
        dosage: "200 mg",
        startDate: "2026-12-02",
      }),
    });
  });

  it("rejects a missing patient", async () => {
    prisma.patient.findUnique.mockResolvedValue(null);

    await expect(service.create(99, dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rejects a second active prescription for the same medicine", async () => {
    prisma.prescription.findFirst.mockResolvedValue({ medicationName: "Ibuprofen" });

    await expect(service.create(1, dto)).rejects.toThrow(/already has an active prescription for Ibuprofen/);
    expect(prisma.prescription.create).not.toHaveBeenCalled();
  });

  it("checks for duplicates without case sensitivity", async () => {
    await service.create(1, dto);

    expect(prisma.prescription.findFirst).toHaveBeenCalledWith({
      where: {
        patientId: 1,
        active: true,
        medicationName: { equals: "Ibuprofen", mode: "insensitive" },
      },
    });
  });

  it("rejects an end date before the start date", async () => {
    await expect(
      service.create(1, { ...dto, startDate: "2026-12-10", endDate: "2026-12-05" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("stops an active prescription", async () => {
    prisma.prescription.findUnique.mockResolvedValue({ id: 4 });
    prisma.prescription.updateMany.mockResolvedValue({ count: 1 });
    prisma.prescription.findUniqueOrThrow.mockResolvedValue({ id: 4, active: false });

    const result = await service.stop(4);

    expect(prisma.prescription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 4, active: true } }),
    );
    expect(result.active).toBe(false);
  });

  it("answers 409 when the prescription is already stopped", async () => {
    prisma.prescription.findUnique.mockResolvedValue({ id: 4 });
    prisma.prescription.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.stop(4)).rejects.toBeInstanceOf(ConflictException);
  });

  it("answers 404 for an unknown prescription", async () => {
    prisma.prescription.findUnique.mockResolvedValue(null);

    await expect(service.stop(404)).rejects.toBeInstanceOf(NotFoundException);
  });
});
