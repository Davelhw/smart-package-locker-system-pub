import { ApiProperty } from '@nestjs/swagger';

export class AvailabilityCountDto {
  @ApiProperty()
  available!: number;

  @ApiProperty()
  occupied!: number;
}

export class StationAvailabilitySummaryDto {
  @ApiProperty({
    type: AvailabilityCountDto,
  })
  SMALL!: AvailabilityCountDto;

  @ApiProperty({
    type: AvailabilityCountDto,
  })
  MEDIUM!: AvailabilityCountDto;

  @ApiProperty({
    type: AvailabilityCountDto,
  })
  LARGE!: AvailabilityCountDto;
}

export class StationAvailabilityDataDto {
  @ApiProperty()
  stationId!: string;

  @ApiProperty({
    type: StationAvailabilitySummaryDto,
  })
  summary!: StationAvailabilitySummaryDto;

  @ApiProperty({
    type: AvailabilityCountDto,
  })
  totals!: AvailabilityCountDto;
}

export class StationAvailabilityResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: StationAvailabilityDataDto,
  })
  data!: StationAvailabilityDataDto;
}
