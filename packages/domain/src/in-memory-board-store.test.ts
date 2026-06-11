import { boardStoreContract } from "./board-store-contract";
import { InMemoryBoardStore } from "./in-memory-board-store";

boardStoreContract(() => new InMemoryBoardStore());
