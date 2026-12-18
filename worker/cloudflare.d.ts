/**
 * The few Cloudflare Workers types the relay uses (spec 013 plan: no `@cloudflare/workers-types`
 * dependency). They describe the runtime's own objects; nothing here is implemented.
 */

interface DurableObjectId {
  toString(): string;
}

interface DurableObjectStub {
  fetch(request: Request | string): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}

interface DurableObjectState {
  readonly id: DurableObjectId;
  /**
   * Takes a socket that outlives the object's sleep: its events come to the class's
   * `webSocketMessage`, `webSocketClose` and `webSocketError` instead of listeners.
   */
  acceptWebSocket(socket: WorkerWebSocket): void;
  /** The sockets taken by `acceptWebSocket` and still connected. */
  getWebSockets(): WorkerWebSocket[];
}

/** The server side of a socket: `accept()` and its listeners, or `acceptWebSocket`. */
interface WorkerWebSocket {
  accept(): void;
  send(message: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: 'message', handler: (event: { data: unknown }) => void): void;
  addEventListener(type: 'close' | 'error', handler: () => void): void;
}

declare const WebSocketPair: {
  new (): { 0: WorkerWebSocket; 1: WorkerWebSocket };
};

interface ResponseInit {
  webSocket?: WorkerWebSocket;
}
