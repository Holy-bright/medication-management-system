import { Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { PatientsModule } from "./patients/patients.module.js";
import { PrescriptionsModule } from "./prescriptions/prescriptions.module.js";
import { DosesModule } from "./doses/doses.module.js";

@Module({
  imports: [PrismaModule, AuthModule, PatientsModule, PrescriptionsModule, DosesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
