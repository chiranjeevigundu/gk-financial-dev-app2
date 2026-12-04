import { io, type Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;
let currentToken: string | null = null;

export function connectSocket(token: string): Socket {
    if (socketInstance && currentToken === token) {
        if (!socketInstance.connected) {
            socketInstance.connect();
        }
        return socketInstance;
    }

    if (socketInstance) {
        socketInstance.disconnect();
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    currentToken = token;
    socketInstance = io(socketUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
    });

    return socketInstance;
}

export function getSocket(): Socket | null {
    return socketInstance;
}

export function disconnectSocket(): void {
    if (socketInstance) {
        socketInstance.disconnect();
        socketInstance = null;
        currentToken = null;
    }
}
