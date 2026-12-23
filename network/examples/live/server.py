import asyncio
from websockets.asyncio.server import serve, broadcast
from websockets.exceptions import ConnectionClosed

clients = set()


async def chat(ws):
    clients.add(ws)
    try:
        async for message in ws:
            if isinstance(message, str):
                broadcast(clients, message)
    except ConnectionClosed:
        pass
    finally:
        clients.discard(ws)


async def main():
    async with serve(chat, "127.0.0.1", 9125, max_size=2048,
                     origins=["http://127.0.0.1:9081"]):
        print("ws://127.0.0.1:9125", flush=True)
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
