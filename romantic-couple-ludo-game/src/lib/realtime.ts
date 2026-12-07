import { EventEmitter } from "node:events";

export type RoomRealtimeEvent =
  | { kind: "state"; version: number; at: number }
  | { kind: "chat"; messageId: number; at: number }
  | { kind: "reaction"; reactionId: number; at: number }
  | { kind: "presence"; at: number };

const globalForRealtime = globalThis as typeof globalThis & {
  __coupleLudoRealtimeBus?: EventEmitter;
};

function getBus(): EventEmitter {
  if (!globalForRealtime.__coupleLudoRealtimeBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalForRealtime.__coupleLudoRealtimeBus = emitter;
  }
  return globalForRealtime.__coupleLudoRealtimeBus;
}

export function emitRoomEvent(roomCode: string, event: RoomRealtimeEvent): void {
  const bus = getBus();
  bus.emit(`room:${roomCode.toUpperCase()}`, event);
}

export function subscribeRoomEvents(
  roomCode: string,
  listener: (event: RoomRealtimeEvent) => void
): () => void {
  const bus = getBus();
  const channel = `room:${roomCode.toUpperCase()}`;
  bus.on(channel, listener);
  return () => {
    bus.off(channel, listener);
  };
}
