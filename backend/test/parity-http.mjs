import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';

const origin = process.env.V15_TEST_URL || 'http://127.0.0.1:5197';
const sockets = [];

async function request(route, token, method = 'GET', body) {
  const response = await fetch(`${origin}/api/v1${route}`, {
    method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const payload = await response.json();
  return { status: response.status, data: payload.data, error: payload.error };
}

async function valid(...args) {
  const response = await request(...args);
  assert(response.status < 300, `${args[0]} returned ${response.status} ${JSON.stringify(response.error)}`);
  return response.data;
}

async function register() {
  const username = `v15_${randomUUID().slice(0, 8)}`;
  return valid('/auth/register', null, 'POST', { username, email: `${username}@example.test`, password: randomUUID() });
}

async function connect(account, matchId) {
  const socket = io(`${origin}/game`, { auth: { token: account.accessToken }, transports: ['websocket'] });
  sockets.push(socket);
  const ack = await socket.timeout(8000).emitWithAck('match:join', { matchId });
  assert.equal(ack.ok, true);
  return socket;
}

try {
  const [host, guest, outsider] = await Promise.all([register(), register(), register()]);
  const { room } = await valid('/rooms', host.accessToken, 'POST', {
    mapId: 'central-castle', maxPlayers: 2, rulesetId: 'classic-v2', durationMode: 'unlimited',
  });
  const roomPath = `/rooms/${room.roomId}`;
  await valid(`${roomPath}/join`, guest.accessToken, 'POST', {});
  await valid(`${roomPath}/ready`, guest.accessToken, 'PATCH', { isReady: true });
  const { matchId } = await valid(`${roomPath}/start`, host.accessToken, 'POST', {
    rulesetId: 'classic-v2', contentVersion: 'central-castle@2',
  });
  const [hostSocket, guestSocket] = await Promise.all([connect(host, matchId), connect(guest, matchId)]);
  const uri = `/matches/${matchId}`;
  const snapshot = account => valid(uri, account.accessToken);
  const act = (account, action, body) => request(`${uri}/actions/${action}`, account.accessToken, 'POST', body);
  const body = version => ({ clientActionId: randomUUID(), expectedStateVersion: version, contentVersion: 'central-castle@2' });
  const initial = await snapshot(host);
  assert.equal((await request(uri, outsider.accessToken)).status, 403);
  assert(!('gameplayState' in initial) && !('chanceDeck' in initial.parity));
  let rolling = host;
  let waiting = guest;
  if (initial.parity.opening) {
    assert.equal(initial.currentPlayerId, null);
    assert.equal(initial.parity.clock.deadline, null);
    let current = initial;
    for (const account of [host, guest]) {
      const reply = await act(account, 'opening-ready', body(current.stateVersion));
      assert.equal(reply.status, 200, JSON.stringify(reply.error));
      current = await snapshot(host);
    }
    while (current.parity.opening?.pending.length) {
      const seat = current.parity.opening.pending[0];
      const player = current.players.find(candidate => candidate.seatOrder === seat);
      const account = player.userId === host.user.id ? host : guest;
      const reply = await act(account, 'opening-roll', body(current.stateVersion));
      assert.equal(reply.status, 200, JSON.stringify(reply.error));
      current = await snapshot(host);
    }
    assert(current.players.every(player => player.position === 0));
    const finalOrder = current.parity.opening.order;
    assert.deepEqual((await snapshot(guest)).parity.opening.order, finalOrder);
    const until = Date.now() + 12_000;
    while (current.parity.opening && Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, 250));
      current = await snapshot(host);
    }
    assert.equal(current.parity.opening, null);
    assert.deepEqual(current.parity.turnOrder, finalOrder);
    assert.equal(current.parity.clock.deadline, null);
    if (current.players.find(player => player.playerId === current.currentPlayerId).userId === guest.user.id) {
      rolling = guest;
      waiting = host;
    }
  }

  const ready = await snapshot(rolling);
  const command = body(ready.stateVersion);
  assert(ready.allowedActions.includes('roll-dice'));
  assert.equal((await act(waiting, 'roll-dice', body(ready.stateVersion))).status, 409);
  assert.equal((await act(rolling, 'roll-dice', { ...command, dice: [6, 6] })).status, 400);
  const eventFor = socket => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Missing committed Socket.IO roll')), 8000);
    socket.on('game:parity', event => {
      if (!event.payload.roll) return;
      clearTimeout(timer);
      resolve(event);
    });
  });
  const synchronized = Promise.all([eventFor(hostSocket), eventFor(guestSocket)]);
  const [first, duplicate, competing] = await Promise.all([
    act(rolling, 'roll-dice', command), act(rolling, 'roll-dice', command), act(waiting, 'roll-dice', body(ready.stateVersion)),
  ]);
  assert.equal(first.status, 200, JSON.stringify(first.error));
  assert.deepEqual(first, duplicate);
  assert(['STATE_VERSION_CONFLICT', 'INVALID_ACTION'].includes(competing.error.code));
  assert.equal((await act(rolling, 'roll-dice', body(ready.stateVersion))).error.code, 'STATE_VERSION_CONFLICT');
  const [a, b] = await synchronized;
  assert.deepEqual(a, b);
  const [after, mirrored] = await Promise.all([snapshot(rolling), snapshot(waiting)]);
  assert.equal(after.stateVersion, ready.stateVersion + 1);
  assert.deepEqual(after.players, mirrored.players);
  assert.deepEqual(after.dice, a.payload.roll);
  console.log('PASS authenticated Classic round trip, version conflict, idempotent receipt and synchronized committed dice');
} finally {
  for (const socket of sockets) socket.disconnect();
}
