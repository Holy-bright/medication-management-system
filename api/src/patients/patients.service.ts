import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { Role } from "../generated/prisma/enums.js";
import type { AuthUser } from "../auth/jwt.strategy.js";
import { isUniqueViolation } from "../common/prisma-errors.js";
import { patientVisibility } from "../common/patient-visibility.js";
import { CreatePatientDto } from "./dto/create-patient.dto.js";
import { AssignNursesDto } from "./dto/assign-nurses.dto.js";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

const WITH_DETAILS = {
  prescriptions: {
    where: { active: true },
    orderBy: { medicationName: "asc" },
  },
  nurses: { select: { id: true, name: true } },
} as const;

@Injectable()
export class PatientsService {
  constructor(private prisma: PrismaService) {}

  // Admins see everyone. A nurse sees only the patients assigned to them.
  private visibleTo(user: AuthUser) {
    return patientVisibility(user);
  }

  private toPositiveInt(value: string | undefined, fallback: number, max?: number) {
    const parsed = Number.parseInt(value ?? "", 10);
    if (!Number.isInteger(parsed) || parsed < 1) return fallback;
    return max ? Math.min(parsed, max) : parsed;
  }

  async findAll(
    user: AuthUser,
    query: { search?: string; ward?: string; page?: string; limit?: string },
  ) {
    const page = this.toPositiveInt(query.page, 1);
    const limit = this.toPositiveInt(query.limit, DEFAULT_LIMIT, MAX_LIMIT);
    const search = query.search?.trim();
    const ward = query.ward?.trim();

    const where = {
      ...this.visibleTo(user),
      ...(ward ? { ward } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { recordNumber: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        include: WITH_DETAILS,
        orderBy: [{ ward: "asc" }, { bed: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.patient.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async listWards(user: AuthUser) {
    const rows = await this.prisma.patient.findMany({
      where: this.visibleTo(user),
      distinct: ["ward"],
      select: { ward: true },
      orderBy: { ward: "asc" },
    });
    return rows.map((row) => row.ward);
  }

  async findOne(user: AuthUser, id: number) {
    const patient = await this.prisma.patient.findFirst({
      where: { id, ...this.visibleTo(user) },
      include: WITH_DETAILS,
    });
    // A patient the nurse is not assigned to looks the same as a missing one.
    if (!patient) throw new NotFoundException(`Patient ${id} not found`);
    return patient;
  }

  listNurses() {
    return this.prisma.user.findMany({
      where: { role: Role.NURSE },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    });
  }

  async create(dto: CreatePatientDto) {
    try {
      return await this.prisma.patient.create({ data: dto });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(`Record number ${dto.recordNumber} is already in use`);
      }
      throw error;
    }
  }

  async assignNurses(id: number, dto: AssignNursesDto) {
    const patient = await this.prisma.patient.findUnique({ where: { id } });
    if (!patient) throw new NotFoundException(`Patient ${id} not found`);

    const found = await this.prisma.user.findMany({
      where: { id: { in: dto.nurseIds }, role: Role.NURSE },
      select: { id: true },
    });
    const foundIds = new Set(found.map((nurse) => nurse.id));
    const invalid = dto.nurseIds.filter((nurseId) => !foundIds.has(nurseId));
    if (invalid.length > 0) {
      throw new BadRequestException(`These ids are not nurses: ${invalid.join(", ")}`);
    }

    return this.prisma.patient.update({
      where: { id },
      data: { nurses: { set: dto.nurseIds.map((nurseId) => ({ id: nurseId })) } },
      include: WITH_DETAILS,
    });
  }
}
