import { Module } from "@nestjs/common";
import { DosesController } from "./doses.controller.js";
import { DosesService } from "./doses.service.js";

@Module({
  controllers: [DosesController],
  providers: [DosesService],
})
export class DosesModule {}
