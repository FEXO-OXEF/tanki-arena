import asyncio
import json
import re
import time
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

ORIGIN = "https://nightzzz.duckdns.org:8091"
rooms = {}
connections = set()


async def deliver(socket, packet):
    if socket.transport.get_write_buffer_size() > 65536:
        socket.transport.close()
        return
    try:
        await asyncio.wait_for(socket.send(packet), 2)
    except (ConnectionClosed, TimeoutError):
        socket.transport.close()


def encode(event, **payload):
    return json.dumps(dict(event=event, **payload), ensure_ascii=False, separators=(",", ":"))


async def broadcast(members, packet, exclude=None):
    targets = [peer for peer in members if peer != exclude]
    if targets:
        await asyncio.gather(*(deliver(peer, packet) for peer in targets))


async def announce(members):
    await broadcast(members, encode("roster", players=list(members.values())))


async def reject(socket, text):
    await socket.send(encode("error", text=text))
    await socket.close(1008)


async def handle(socket):
    if len(connections) >= 64 or socket.request.path != "/ws":
        await socket.close(1013)
        return
    connections.add(socket)
    members = None
    try:
        hello = json.loads(await asyncio.wait_for(socket.recv(), 6))
        code = hello["code"]
        player = hello["player"]
        uid = player["id"]
        if not re.fullmatch(r"[A-F0-9]{16}", code) or not re.fullmatch(r"[a-f0-9-]{36}", uid):
            return
        if not isinstance(player["name"], str):
            return
        if hello.get("create") is True:
            if code in rooms:
                await reject(socket, "Этот ID занят. Создай комнату ещё раз.")
                return
            rooms[code] = {}
        elif code not in rooms:
            await reject(socket, "Комната по этому ID не найдена. Проверь ID и попроси друга оставить игру открытой.")
            return
        group = rooms[code]
        if len(group) >= 8 or any(p["id"] == uid for p in group.values()):
            await reject(socket, "Комната заполнена или игрок уже подключён.")
            return
        settings = player.get("settings", {})
        if not isinstance(settings, dict):
            settings = {}
        members = group
        members[socket] = dict(id=uid, name=player["name"][:20], settings={
            "enemies": settings.get("enemies", 3), "difficulty": settings.get("difficulty", "normal")},
                               mode="versus" if player.get("mode") == "versus" else "coop")
        await announce(members)
        last_chat = 0
        window, count = time.monotonic(), 0
        async for raw in socket:
            now = time.monotonic()
            if now - window >= 1:
                window, count = now, 0
            count += 1
            if count > 45:
                await socket.close(1008)
                return
            data = json.loads(raw)
            event = data["event"]
            payload = data["payload"]
            if not isinstance(payload, dict):
                return
            payload["id"] = uid
            host = next(iter(members))
            if event == "input" and socket != host:
                await deliver(host, encode(event, payload=payload))
            elif event in ("state", "effects") and socket == host:
                await broadcast(members, encode(event, payload=payload), socket)
            elif event == "message":
                text = payload.get("text")
                ok = isinstance(text, str) and 0 < len(text.strip()) <= 160 and now - last_chat >= .5
                if ok:
                    last_chat = now
                    await broadcast(members, encode(event, payload=dict(id=uid, text=text)), socket)
                await deliver(socket, encode("ack", seq=data.get("seq"), ok=ok))
    except (ConnectionClosed, TimeoutError, ValueError, TypeError, KeyError, RecursionError):
        pass
    finally:
        connections.discard(socket)
        if members is not None:
            members.pop(socket, None)
            if members:
                await announce(members)
            else:
                rooms.pop(code, None)


async def main():
    async with serve(handle, "127.0.0.1", 8092, origins=[ORIGIN], max_size=32768,
                     max_queue=4, compression=None, ping_interval=15, ping_timeout=12,
                     close_timeout=2, open_timeout=5, server_header=None):
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
