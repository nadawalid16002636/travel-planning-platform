import { Controller, HttpCode, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrors, Roles } from '../common/decorators.js';
import { Role } from '../common/roles.js';
import { FxService } from './fx.service.js';

/** ITN-18 / ITN-S05: lets an admin trigger the provider refresh on demand (normally a daily job). */
@ApiTags('FX')
@ApiCookieAuth()
@ApiErrors(401, [403, 'Admins only'])
@Roles(Role.ADMIN)
@Controller('fx')
export class FxController {
  constructor(private readonly fx: FxService) {}

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Refresh cached FX rates now; on provider failure the last cached rates are kept',
  })
  @ApiOkResponse({
    schema: {
      example: { status: 'available', source: 'cached_fallback', fallbackReason: 'provider_unavailable', rateDate: '2026-12-13' },
    },
  })
  async refresh() {
    const result = await this.fx.refreshSnapshotOrFallback();
    if (result.status === 'unavailable') return { status: result.status, reason: result.reason };
    return {
      status: result.status,
      source: result.source,
      fallbackReason: result.fallbackReason,
      rateDate: result.snapshot.rateDate,
      fetchedAt: result.snapshot.fetchedAt,
      currencies: Object.keys(result.snapshot.rates).length,
    };
  }
}
