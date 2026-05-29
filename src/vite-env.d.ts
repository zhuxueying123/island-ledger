/// <reference types="vite/client" />

import type { LedgerRecord } from './types';

declare global {
  interface Window {
    ledgerApi?: {
      load: () => Promise<LedgerRecord[]>;
      save: (records: LedgerRecord[]) => Promise<LedgerRecord[]>;
    };
  }
}
