import { Router } from 'express';
import * as controller from '../../controllers/v1/message.mjs';
import { canGetMessages, canPostMessage } from '../../ext/checkPermissions.mjs';
import * as loaders from '../../middleware/loaders.mjs';
import { canDo } from '../../middleware/permissions.mjs';

export const message = Router({ mergeParams: true })
  .post(
    '/',
    loaders.loadResource('chatId', loaders.loadChatResource),
    canDo(canPostMessage),
    controller.post,
  )
  .get(
    '/',
    loaders.loadResource('chatId', loaders.loadChatResource),
    canDo(canGetMessages),
    controller.getMany,
  );
