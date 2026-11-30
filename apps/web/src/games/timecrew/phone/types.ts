import type { ClientAction, TimecrewPlayerView } from '@partybox/timecrew/client';
import type { ActResult } from '../../registry';

export interface ScreenProps {
  view: TimecrewPlayerView;
  /** Sends an action; `quiet` keeps a failure off the error toast. */
  send: (action: ClientAction, quiet?: boolean) => Promise<ActResult>;
  /** An action is in flight: buttons stay disabled so a double tap sends once. */
  busy: boolean;
  /** Where this screen keeps a draft of `kind`, so it survives a refresh. */
  draftKey: (kind: string) => string;
}
