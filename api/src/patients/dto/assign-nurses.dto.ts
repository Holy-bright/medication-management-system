import { ArrayMaxSize, ArrayUnique, IsArray, IsInt } from "class-validator";

export class AssignNursesDto {
  // An empty list removes every assignment.
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsInt({ each: true })
  nurseIds!: number[];
}
