import * as Y from "yjs";
import { boardStoreContract } from "@board/domain/board-store-contract";
import { YjsBoardStore } from "./yjs-board-store";

boardStoreContract(() => new YjsBoardStore(new Y.Doc()));
