import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateFamilyDto {
  @IsString()
  @IsNotEmpty({ message: 'Family name is required' })
  @MaxLength(100)
  name: string;
}
