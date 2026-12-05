import { Module } from '@gapi/core';

import { AccountController } from './account.controller';
import { AccountService } from './account.service';

/**
 * The `account` domain: who is calling (`me`, `viewer`), the record of an
 * account (`users`) recorded when the person signs in.
 */
@Module({
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
