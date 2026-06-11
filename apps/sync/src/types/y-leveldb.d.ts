// y-leveldb ships types, but its package.json "exports" map prevents the
// "Bundler" resolver from finding them. Declare the small surface we use.
declare module "y-leveldb" {
  import type * as Y from "yjs";

  export class LeveldbPersistence {
    constructor(location: string);
    getYDoc(docName: string): Promise<Y.Doc>;
    storeUpdate(docName: string, update: Uint8Array): Promise<void>;
    clearDocument(docName: string): Promise<void>;
    destroy(): Promise<void>;
  }
}
