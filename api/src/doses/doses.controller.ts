import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { DosesService } from "./doses.service.js";
import { RecordDoseDto } from "./dto/record-dose.dto.js";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { Roles } from "../auth/roles.decorator.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthUser } from "../auth/jwt.strategy.js";

@Controller()
export class DosesController {
  constructor(private dosesService: DosesService) {}

  @UseGuards(JwtAuthGuard)
  @Get("doses/schedule")
  schedule(@CurrentUser() user: AuthUser, @Query("date") date?: string) {
    return this.dosesService.schedule(user, date);
  }

  @UseGuards(JwtAuthGuard)
  @Post("doses")
  record(@CurrentUser() user: AuthUser, @Body() dto: RecordDoseDto) {
    return this.dosesService.record(user, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("ADMIN")
  @Get("admin/missed-doses")
  missedAlerts(@Query("date") date?: string) {
    return this.dosesService.missedAlerts(date);
  }
}
