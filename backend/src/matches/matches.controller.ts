import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard';
import { matchNotFound, validationError } from '../common/errors';
import { RateLimit } from '../common/rate-limit.guard';
import { body, int, isUuid, str, uuid } from '../common/validate';
import { actionFields, type MatchAction } from '../game/parity/actions';
import { ActionRequest, MatchesService } from './matches.service';

function deedIds(value: unknown, field: string) {
  if (!Array.isArray(value) || value.length > 28) throw validationError(`${field} must contain at most 28 deeds.`);
  return value.map(id => int(id, field, 0, 39));
}

@Controller('matches')
@UseGuards(AuthGuard)
export class MatchesController {
  constructor(private readonly matches: MatchesService) {}

  // Fixed route must precede the dynamic :matchId route.
  @Get('active')
  active(@UserId() userId: string) {
    return this.matches.listActive(userId);
  }

  @Get(':matchId')
  snapshot(@Param('matchId') matchId: string, @UserId() userId: string, @Query('activityAfter') activityAfter?: string) {
    if (!isUuid(matchId)) throw matchNotFound();
    if (activityAfter !== undefined && (typeof activityAfter !== 'string' || !/^\d{1,10}$/.test(activityAfter))) {
      throw validationError('activityAfter must be a non-negative event sequence.');
    }
    const cursor = activityAfter === undefined ? undefined : int(Number(activityAfter), 'activityAfter', 0, 2147483647);
    return this.matches.getSnapshot(matchId, userId, cursor);
  }

  /**
   * Every match mutation. The body always carries clientActionId (UUID),
   * expectedStateVersion and contentVersion. The client never sends dice, money or positions.
   */
  @Post(':matchId/actions/:action')
  @HttpCode(200)
  @RateLimit(120, 60)
  act(@Param('matchId') matchId: string, @Param('action') action: string, @UserId() userId: string, @Body() raw: unknown) {
    if (!isUuid(matchId)) throw matchNotFound();
    if (!Object.hasOwn(actionFields, action)) throw validationError(`Unknown action "${action}".`);
    const name = action as MatchAction;
    const extra = actionFields[name];
    const b = body(raw, ['clientActionId', 'expectedStateVersion', 'contentVersion', ...extra]);

    const request: ActionRequest = {
      clientActionId: uuid(b.clientActionId, 'clientActionId'),
      expectedStateVersion: int(b.expectedStateVersion, 'expectedStateVersion', 0, 2147483647),
      contentVersion: str(b.contentVersion, 'contentVersion', { max: 80 }),
    };
    if (extra.includes('spaceId')) request.spaceId = int(b.spaceId, 'spaceId', 0, 39);
    if (extra.includes('cardId')) request.cardId = str(b.cardId, 'cardId', { max: 64 });
    if (extra.includes('targetPlayerId')) request.targetPlayerId = uuid(b.targetPlayerId, 'targetPlayerId');
    if (extra.includes('increment')) request.increment = int(b.increment, 'increment', 1, 2147483647);
    if (extra.includes('vaultIndex')) request.vaultIndex = int(b.vaultIndex, 'vaultIndex', 0, 2);
    if (extra.includes('offerCash')) request.offerCash = int(b.offerCash, 'offerCash', 0, 2147483647);
    if (extra.includes('requestCash')) request.requestCash = int(b.requestCash, 'requestCash', 0, 2147483647);
    if (extra.includes('offerProperties')) request.offerProperties = deedIds(b.offerProperties, 'offerProperties');
    if (extra.includes('requestProperties')) request.requestProperties = deedIds(b.requestProperties, 'requestProperties');

    return this.matches.performAction(matchId.toLowerCase(), userId, name, request);
  }
}
