import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { RankingListResponseDto } from '../../rankings/dto/ranking-response.dto';

/**
 * What anyone other than the user themselves (or an admin) sees on
 * `GET /users/:id`: the same lightweight ranking summaries as the profile,
 * without email, role, liked rankings or other private fields.
 */
@Exclude()
export class PublicUserProfileResponseDto {
  @Expose()
  @Transform(({ obj }) => {
    const typedObj = obj as { _id?: { toString: () => string } };
    return typedObj._id?.toString();
  })
  @ApiProperty({ example: '507f1f77bcf86cd799439011' })
  _id: string;

  @Expose()
  @ApiProperty({ example: 'john_doe' })
  username: string;

  @Expose()
  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg' })
  profilePic?: string;

  @Expose()
  @Type(() => RankingListResponseDto)
  @ApiProperty({ type: [RankingListResponseDto] })
  rankings: RankingListResponseDto[];

  @Expose()
  @ApiProperty({ example: 42, description: 'Total count of ranked pokemon' })
  rankedPokemonCount: number;
}
