import { Body, Controller, Param, ParseIntPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { PrescriptionsService } from "./prescriptions.service.js";
import { CreatePrescriptionDto } from "./dto/create-prescription.dto.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { Roles } from "../auth/roles.decorator.js";

@Controller()
export class PrescriptionsController {
  constructor(private prescriptionsService: PrescriptionsService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("ADMIN")
  @Post("admin/patients/:patientId/prescriptions")
  create(
    @Param("patientId", ParseIntPipe) patientId: number,
    @Body() dto: CreatePrescriptionDto,
  ) {
    return this.prescriptionsService.create(patientId, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("ADMIN")
  @Patch("admin/prescriptions/:id/stop")
  stop(@Param("id", ParseIntPipe) id: number) {
    return this.prescriptionsService.stop(id);
  }
}
