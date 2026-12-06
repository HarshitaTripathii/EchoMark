import Dexie from "dexie";
import type { SaveRecord } from "./types";

class EchoMarkDB extends Dexie {
  saves!: Dexie.Table<SaveRecord, string>;

  constructor() {
    super("echomark");
    this.version(1).stores({ saves: "id" });
  }
}

export const db = new EchoMarkDB();
