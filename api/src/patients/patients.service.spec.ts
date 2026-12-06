import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { PatientsService } from "./patients.service.js";
import type { PrismaService } from "../prisma/prisma.service.js";

const NURSE = { userId: 5, role: "NURSE" };
const ADMIN = { userId: 1, role: "ADMIN" };

describe("PatientsService", () => {
  const prisma = {
    patient: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    user: { findMany: vi.fn() },
  };
  const service = new PatientsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.patient.findMany.mockResolvedValue([]);
    prisma.patient.count.mockResolvedValue(0);
  });

  it("limits a nurse to assigned patients", async () => {
    await service.findAll(NURSE, {});

    expect(prisma.patient.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { nurses: { some: { id: 5 } } } }),
    );
  });

  it("lets an admin see every patient", async () => {
    await service.findAll(ADMIN, {});

    expect(prisma.patient.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {} }));
  });

  it("caps the page size and falls back on bad paging values", async () => {
    await service.findAll(ADMIN, { limit: "5000", page: "abc" });

    expect(prisma.patient.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 50 }),
    );
  });

  it("searches name and record number without case sensitivity", async () => {
    await service.findAll(ADMIN, { search: " grace " });

    const call = prisma.patient.findMany.mock.calls[0][0];
    expect(call.where.OR).toEqual([
      { name: { contains: "grace", mode: "insensitive" } },
      { recordNumber: { contains: "grace", mode: "insensitive" } },
    ]);
  });

  it("returns paging details", async () => {
    prisma.patient.count.mockResolvedValue(23);

    const result = await service.findAll(ADMIN, { limit: "10", page: "2" });

    expect(result.meta).toEqual({ total: 23, page: 2, limit: 10, totalPages: 3 });
  });

  it("answers 404 for a patient the nurse is not assigned to", async () => {
    prisma.patient.findFirst.mockResolvedValue(null);

    await expect(service.findOne(NURSE, 9)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.patient.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 9, nurses: { some: { id: 5 } } } }),
    );
  });

  it("turns a duplicate record number into a 409", async () => {
    prisma.patient.create.mockRejectedValue({ code: "P2002" });

    await expect(
      service.create({ name: "Test", recordNumber: "MRN-1", ward: "A", bed: "1" }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("refuses to assign ids that are not nurses", async () => {
    prisma.patient.findUnique.mockResolvedValue({ id: 3 });
    prisma.user.findMany.mockResolvedValue([{ id: 5 }]);

    await expect(service.assignNurses(3, { nurseIds: [5, 99] })).rejects.toThrow(
      new BadRequestException("These ids are not nurses: 99"),
    );
    expect(prisma.patient.update).not.toHaveBeenCalled();
  });

  it("replaces the assigned nurses", async () => {
    prisma.patient.findUnique.mockResolvedValue({ id: 3 });
    prisma.user.findMany.mockResolvedValue([{ id: 5 }, { id: 6 }]);
    prisma.patient.update.mockResolvedValue({ id: 3 });

    await service.assignNurses(3, { nurseIds: [5, 6] });

    expect(prisma.patient.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { nurses: { set: [{ id: 5 }, { id: 6 }] } },
      }),
    );
  });
});
