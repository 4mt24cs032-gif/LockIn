import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../utils/env';
import { useAuth } from './AuthContext';

export const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    if (!token || !user) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setIsConnected(false);
      setOnlineUsers([]);
      return undefined;
    }

    const nextSocket = io(SOCKET_URL || window.location.origin, {
      auth: { token },
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    nextSocket.on('connect', () => {
      setIsConnected(true);
    });

    nextSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    nextSocket.on('online_users', (users) => {
      setOnlineUsers(Array.isArray(users) ? users.map(String) : []);
    });

    nextSocket.on('user_online', (userId) => {
      const id = String(userId);
      setOnlineUsers((prev) => (prev.includes(id) ? prev : [...prev, id]));
    });

    nextSocket.on('user_offline', (userId) => {
      const id = String(userId);
      setOnlineUsers((prev) => prev.filter((item) => item !== id));
    });

    setSocket(nextSocket);

    return () => {
      nextSocket.disconnect();
      setIsConnected(false);
    };
  }, [token, user?.id, user?._id]);

  const isUserOnline = useCallback(
    (userId) => onlineUsers.includes(String(userId)),
    [onlineUsers]
  );

  const joinConversation = useCallback(
    (conversationId) => {
      if (socket && conversationId) {
        socket.emit('join_conversation', conversationId);
      }
    },
    [socket]
  );

  const leaveConversation = useCallback(
    (conversationId) => {
      if (socket && conversationId) {
        socket.emit('leave_conversation', conversationId);
      }
    },
    [socket]
  );

  const emitTyping = useCallback(
    (conversationId) => {
      if (socket && conversationId) {
        socket.emit('typing', { conversationId });
      }
    },
    [socket]
  );

  const emitStopTyping = useCallback(
    (conversationId) => {
      if (socket && conversationId) {
        socket.emit('stop_typing', { conversationId });
      }
    },
    [socket]
  );

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        onlineUsers,
        isUserOnline,
        joinConversation,
        leaveConversation,
        emitTyping,
        emitStopTyping,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}

export default SocketContext;
