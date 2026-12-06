import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";
import { DoseSlot } from "../../generated/prisma/enums.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class CreatePrescriptionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  medicationName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  dosage!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  instructions?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsEnum(DoseSlot, { each: true })
  slots!: DoseSlot[];

  @IsOptional()
  @Matches(DATE_PATTERN, { message: "startDate must look like 2026-12-05" })
  @IsISO8601({ strict: true }, { message: "startDate must be a real calendar date" })
  startDate?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: "endDate must look like 2026-12-05" })
  @IsISO8601({ strict: true }, { message: "endDate must be a real calendar date" })
  endDate?: string;
}
