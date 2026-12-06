import { IsEnum, IsInt, IsOptional, IsString, Min, MaxLength } from "class-validator";
import { DoseSlot } from "../../generated/prisma/enums.js";

export class RecordDoseDto {
  @IsInt()
  @Min(1)
  prescriptionId!: number;

  @IsEnum(DoseSlot)
  slot!: DoseSlot;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
