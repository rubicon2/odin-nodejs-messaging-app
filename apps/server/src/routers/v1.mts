import { Router } from 'express';
import { auth } from './v1/auth.mjs';
import { chat } from './v1/chat.mjs';
import { invite } from './v1/invite.mjs';
import { user } from './v1/user.mjs';

export const v1 = Router()
  .use('/auth', auth)
  .use('/chat', chat)
  .use('/invite', invite)
  .use('/user', user);
