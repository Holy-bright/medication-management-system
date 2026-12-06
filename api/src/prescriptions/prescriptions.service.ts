import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { getLocalDateAndHour } from "../doses/slot-window.js";
import { CreatePrescriptionDto } from "./dto/create-prescription.dto.js";

@Injectable()
export class PrescriptionsService {
  constructor(private prisma: PrismaService) {}

  async create(patientId: number, dto: CreatePrescriptionDto) {
    const patient = await this.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) throw new NotFoundException(`Patient ${patientId} not found`);

    const startDate = dto.startDate ?? getLocalDateAndHour(new Date()).date;
    if (dto.endDate && dto.endDate < startDate) {
      throw new BadRequestException("endDate cannot be before startDate");
    }

    const medicationName = dto.medicationName.trim();

    // Two active prescriptions for one medicine could cause a double dose.
    const duplicate = await this.prisma.prescription.findFirst({
      where: {
        patientId,
        active: true,
        medicationName: { equals: medicationName, mode: "insensitive" },
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `${patient.name} already has an active prescription for ${duplicate.medicationName}. Stop it first to change the dose.`,
      );
    }

    return this.prisma.prescription.create({
      data: {
        patientId,
        medicationName,
        dosage: dto.dosage.trim(),
        instructions: dto.instructions?.trim() || undefined,
        slots: dto.slots,
        startDate,
        endDate: dto.endDate,
      },
    });
  }

  async stop(id: number) {
    const prescription = await this.prisma.prescription.findUnique({ where: { id } });
    if (!prescription) throw new NotFoundException(`Prescription ${id} not found`);

    // Change it only if it is still active. A second click finds nothing to change.
    const result = await this.prisma.prescription.updateMany({
      where: { id, active: true },
      data: { active: false, endDate: getLocalDateAndHour(new Date()).date },
    });
    if (result.count === 0) {
      throw new ConflictException("This prescription is already stopped");
    }

    return this.prisma.prescription.findUniqueOrThrow({ where: { id } });
  }
}
