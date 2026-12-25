"""Async WebSocket connection manager with standardized event envelopes."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect
from fastapi.encoders import jsonable_encoder

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Tracks live WebSocket subscribers and broadcasts JSON event envelopes."""

    def __init__(self) -> None:
        self._connections: set[WebSocket] = set()

    @property
    def active_count(self) -> int:
        return len(self._connections)

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self._connections.discard(websocket)

    async def send_event(
        self,
        websocket: WebSocket,
        event_type: str,
        data: Any,
    ) -> None:
        envelope = {"type": event_type, "data": jsonable_encoder(data)}
        await websocket.send_json(envelope)

    async def broadcast_json(self, event_type: str, data: Any) -> None:
        """Broadcast an event envelope to all connected clients, pruning dead sockets."""
        envelope = {"type": event_type, "data": jsonable_encoder(data)}
        dead_sockets: list[WebSocket] = []

        for websocket in list(self._connections):
            try:
                await websocket.send_json(envelope)
            except (WebSocketDisconnect, RuntimeError, Exception) as exc:
                logger.debug("Pruning closed WebSocket subscriber: %s", exc)
                dead_sockets.append(websocket)

        for websocket in dead_sockets:
            self._connections.discard(websocket)
