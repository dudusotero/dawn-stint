/**
 * The few Cloudflare Workers types the relay uses (spec 013 plan: no `@cloudflare/workers-types`
 * dependency). They describe the runtime's own objects; nothing here is implemented.
 */

interface DurableObjectId {
  toString(): string;
}

interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}

interface DurableObjectState {
  readonly id: DurableObjectId;
}

/** The server side of a socket accepted by the Worker (not hibernated). */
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
