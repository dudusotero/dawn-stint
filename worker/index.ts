/**
 * The Worker `dawn-stint` (spec 013 FR-008; research R1): the game's static assets are served by
 * Cloudflare from `dist/`; only `/relay/*` reaches this script (`run_worker_first`), which sends a
 * room's WebSocket to the Durable Object of that room's code. Requests from another origin are
 * refused. Nothing is logged or stored.
 */
import { originAllowed } from '../src/net/protocol';
import { isRoomCode } from '../src/net/room';

import { listStub } from './list-object';
export { RoomList } from './list-object';
export { Room } from './room-object';

interface Env {
  readonly ROOMS: DurableObjectNamespace;
  readonly LIST: DurableObjectNamespace;
}

const LIST_PATH = '/relay/list';
const ROOM_PATH = /^\/relay\/rooms\/([A-Z]{4})$/;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const match = ROOM_PATH.exec(url.pathname);
    const code = match?.[1];
    const isList = url.pathname === LIST_PATH;
    if (!isList && (code === undefined || !isRoomCode(code))) {
      return new Response('Not found', { status: 404 });
    }
    if (!originAllowed(request.headers.get('Origin'), request.url)) {
      return new Response('Forbidden', { status: 403 });
    }
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket', { status: 426 });
    }
    // Only an upgrade gets here, so no page can pose as a room telling the list.
    if (isList || code === undefined) return listStub(env.LIST).fetch(request);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  },
};
