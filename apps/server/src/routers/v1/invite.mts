import { Router } from 'express';
import * as controller from '../../controllers/v1/invite.mjs';
import {
  canDeleteInvite,
  canRespondToInvite,
} from '../../ext/checkPermissions.mjs';
import { isAuthenticated } from '../../middleware/auth.mjs';
import * as loaders from '../../middleware/loaders.mjs';
import { canDo } from '../../middleware/permissions.mjs';
import * as tokens from '../../middleware/tokens.mjs';

const loadProtectedRouteMiddleware = [
  tokens.getAccessToken,
  tokens.verifyToken,
  isAuthenticated,
  loaders.loadUser,
];

export const invite = Router()
  .get('/', loadProtectedRouteMiddleware, controller.getMany)
  .post(
    '/:inviteId/accept',
    loadProtectedRouteMiddleware,
    loaders.loadResource('inviteId', loaders.loadInviteResource),
    canDo(canRespondToInvite),
    controller.accept,
  )
  .post(
    '/:inviteId/reject',
    loadProtectedRouteMiddleware,
    loaders.loadResource('inviteId', loaders.loadInviteResource),
    canDo(canRespondToInvite),
    controller.reject,
  )
  .delete(
    '/:inviteId',
    loadProtectedRouteMiddleware,
    loaders.loadResource('inviteId', loaders.loadInviteResource),
    canDo(canDeleteInvite),
    controller.del,
  );
