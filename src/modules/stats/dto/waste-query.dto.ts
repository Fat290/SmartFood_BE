import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class WasteMonthlyQueryDto {
  /** Format "YYYY-MM". Nếu không truyền → tháng hiện tại */
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'month phải có format YYYY-MM (VD: 2026-04)',
  })
  month?: string;

  @IsOptional()
  @IsIn(['PERSONAL', 'FAMILY', 'ALL'])
  scope?: 'PERSONAL' | 'FAMILY' | 'ALL';
}

export class WasteTrendQueryDto {
  /** Số tháng gần nhất muốn lấy (1-12), default 6 */
  @IsOptional()
  @Transform(({ value }) => parseInt(value as string, 10))
  @IsInt()
  @Min(1)
  @Max(12)
  months?: number;

  @IsOptional()
  @IsIn(['PERSONAL', 'FAMILY', 'ALL'])
  scope?: 'PERSONAL' | 'FAMILY' | 'ALL';
}
