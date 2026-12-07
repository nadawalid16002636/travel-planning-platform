import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.dto.js';

/** ACC-15: admins list airlines or hotels, including deactivated ones, to manage their status. */
export class ListProvidersDto extends PaginationQueryDto {
  @ApiProperty({ enum: ['airline', 'hotel'] }) @IsIn(['airline', 'hotel']) type: 'airline' | 'hotel';
  @ApiPropertyOptional({ description: 'Search by name (or airline code)' })
  @IsOptional() @IsString() @MaxLength(100) search?: string;
}
