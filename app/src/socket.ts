import { io } from 'socket.io-client';
import { SERVER_URL } from './config';
import { useStore } from './store';
export const socket = io(SERVER_URL, { autoConnect: false, transports: ['websocket'], auth: (cb) => cb({ token: useStore.getState().token }) });
