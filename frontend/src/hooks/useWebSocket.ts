import { useEffect, useRef, useState } from 'react';

interface WebSocketMessage {
  message: string;
  type: string;
}

export const useWebSocket = (userId: number | undefined) => {
  const [isConnected, setIsConnected] = useState(false);
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!userId) return;

    // Connect to WebSocket server
    const connect = () => {
      // Use ws:// for http and wss:// for https
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      // In development, the backend is usually on port 8000
      const wsUrl = `${protocol}//${window.location.host}/ws/notifications/${userId}/`;
      
      ws.current = new WebSocket(wsUrl);

      ws.current.onopen = () => {
        setIsConnected(true);
      };

      ws.current.onmessage = (event) => {
        try {
          const data: WebSocketMessage = JSON.parse(event.data);
          // Dispatch a custom event that we can listen to anywhere in the app
          const wsEvent = new CustomEvent('ws-notification', { detail: data });
          window.dispatchEvent(wsEvent);
        } catch (error) {
          console.error('Failed to parse WebSocket message', error);
        }
      };

      ws.current.onclose = () => {
        setIsConnected(false);
        // Automatically reconnect after a delay
        setTimeout(connect, 3000);
      };
      
      ws.current.onerror = (error) => {
        console.error('WebSocket Error:', error);
        ws.current?.close();
      };
    };

    connect();

    return () => {
      if (ws.current) {
        ws.current.close();
      }
    };
  }, [userId]);

  return { isConnected };
};
