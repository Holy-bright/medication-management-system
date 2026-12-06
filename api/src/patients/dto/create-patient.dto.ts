import { IsNotEmpty, IsString, Matches, MaxLength } from "class-validator";

export class CreatePatientDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @Matches(/^[A-Z0-9-]{3,20}$/, {
    message: "recordNumber must be 3 to 20 capital letters, digits, or dashes",
  })
  recordNumber!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  ward!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  bed!: string;
}
