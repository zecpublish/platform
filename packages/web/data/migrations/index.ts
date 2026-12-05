import * as status from './008-sync-status';
import * as pending from './007-pending';
import * as heights from './006-mined-heights';
import * as pricing from './005-pricing';
import * as wallet from './004-wallet';
import * as init from './001-init';
import * as likes from './002-likes';
import * as votes from './003-votes';

export default {
  '001': init,
  '002': likes,
  '003': votes,
  '004': wallet,
  '005': pricing,
  '006': heights,
  '007': pending,
  '008': status
}
