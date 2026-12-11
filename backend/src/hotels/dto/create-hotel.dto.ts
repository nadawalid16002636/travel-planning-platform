import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateHotelDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @ApiProperty()
  name: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @ApiProperty()
  city: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @ApiProperty()
  country: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @ApiProperty()
  address: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  starRating?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ApiPropertyOptional({ type: [String] })
  amenities?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5) // GEN-08: up to 5 images per hotel
  // URLs returned by POST /api/uploads (purpose hotel); http://localhost:3000/... when running locally
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false }, { each: true })
  @ApiPropertyOptional({ type: [String], maxItems: 5 })
  photos?: string[];
}
