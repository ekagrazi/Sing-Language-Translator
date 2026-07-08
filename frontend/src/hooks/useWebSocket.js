import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Custom hook for managing a WebSocket connection to the translation backend.
 *
 * Features:
 *  - Auto-reconnect with exponential backoff (1 s → 2 s → 4 s … max 10 s)
 *  - Graceful lifecycle management (cleans up on unmount)
 *  - Typed status: 'connected' | 'connecting' | 'disconnected'
 *
 * @param {string} url  WebSocket URL, e.g. ws://localhost:8000/ws/translate
 */
export default function useWebSocket(url) {
  const [status, setStatus] = useState('disconnected');   // 'connected' | 'connecting' | 'disconnected'
  const [lastMessage, setLastMessage] = useState(null);

  const wsRef = useRef(null);
  const retryRef = useRef(null);
  const backoffRef = useRef(1000);       // current backoff in ms
  const unmountedRef = useRef(false);

  /* ── Connect ─────────────────────────────────────────────────── */
  const connect = useCallback(() => {
    if (unmountedRef.current) return;
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) return;

    setStatus('connecting');
    const ws = new WebSocket(url);

    ws.onopen = () => {
      setStatus('connected');
      backoffRef.current = 1000;  // reset backoff on successful connection
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setLastMessage(data);
      } catch {
        // ignore non-JSON messages
      }
    };

    ws.onclose = () => {
      setStatus('disconnected');
      wsRef.current = null;
      scheduleReconnect();
    };

    ws.onerror = () => {
      ws.close();  // will trigger onclose → reconnect
    };

    wsRef.current = ws;
  }, [url]);

  /* ── Reconnect with exponential backoff ──────────────────────── */
  const scheduleReconnect = useCallback(() => {
    if (unmountedRef.current) return;
    const delay = backoffRef.current;
    backoffRef.current = Math.min(backoffRef.current * 2, 10000);
    retryRef.current = setTimeout(() => connect(), delay);
  }, [connect]);

  /* ── Public: send a Base64 frame ─────────────────────────────── */
  const sendFrame = useCallback((base64Data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(base64Data);
    }
  }, []);

  /* ── Public: send a command (reset | correct) ────────────────── */
  const sendCommand = useCallback((command) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ command }));
    }
  }, []);

  /* ── Public: manual disconnect ───────────────────────────────── */
  const disconnect = useCallback(() => {
    clearTimeout(retryRef.current);
    if (wsRef.current) {
      wsRef.current.onclose = null;   // prevent auto-reconnect
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus('disconnected');
  }, []);

  /* ── Lifecycle ───────────────────────────────────────────────── */
  useEffect(() => {
    unmountedRef.current = false;
    connect();
    return () => {
      unmountedRef.current = true;
      clearTimeout(retryRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { status, lastMessage, sendFrame, sendCommand, disconnect };
}
