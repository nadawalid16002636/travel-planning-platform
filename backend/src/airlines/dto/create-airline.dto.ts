import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, IsOptional, Matches, IsUrl } from 'class-validator';
export class CreateAirlineDto {
  @ApiProperty() @IsString() @Matches(/\S/) name: string;
  @ApiProperty({ example: 'MS' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z0-9]{2,3}$/)
  code: string;
  @ApiProperty() @IsString() @Matches(/\S/) country: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional({
    description: 'URL returned by POST /api/uploads (purpose airline-logo, GEN-08)',
  })
  @IsOptional()
  // our own upload URLs are http://localhost:3000/... when running locally
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  logo?: string;
}
