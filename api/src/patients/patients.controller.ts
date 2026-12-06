import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { PatientsService } from "./patients.service.js";
import { CreatePatientDto } from "./dto/create-patient.dto.js";
import { AssignNursesDto } from "./dto/assign-nurses.dto.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { Roles } from "../auth/roles.decorator.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthUser } from "../auth/jwt.strategy.js";

// Full paths on each route, so nurse routes and /admin routes share one controller.
@Controller()
export class PatientsController {
  constructor(private patientsService: PatientsService) {}

  @UseGuards(JwtAuthGuard)
  @Get("patients")
  findAll(
    @CurrentUser() user: AuthUser,
    @Query("search") search?: string,
    @Query("ward") ward?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.patientsService.findAll(user, { search, ward, page, limit });
  }

  // This route must stay above patients/:id, or "wards" would be read as an id.
  @UseGuards(JwtAuthGuard)
  @Get("patients/wards")
  listWards(@CurrentUser() user: AuthUser) {
    return this.patientsService.listWards(user);
  }

  @UseGuards(JwtAuthGuard)
  @Get("patients/:id")
  findOne(@CurrentUser() user: AuthUser, @Param("id", ParseIntPipe) id: number) {
    return this.patientsService.findOne(user, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("ADMIN")
  @Get("admin/nurses")
  listNurses() {
    return this.patientsService.listNurses();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("ADMIN")
  @Post("admin/patients")
  create(@Body() dto: CreatePatientDto) {
    return this.patientsService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("ADMIN")
  @Patch("admin/patients/:id/nurses")
  assignNurses(@Param("id", ParseIntPipe) id: number, @Body() dto: AssignNursesDto) {
    return this.patientsService.assignNurses(id, dto);
  }
}
