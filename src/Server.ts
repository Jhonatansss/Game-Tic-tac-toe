import express from 'express';
import http from 'http';
import { Server, Socket } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const server = http.createServer(app);

// --- CAMBIO CLAVE: Configuración de CORS ---
const io = new Server(server, {
    cors: {
        origin: "*", // Permite que tu juego de Vite se conecte
        methods: ["GET", "POST"]
    }
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, '../Public')));

interface Players {
    X?: string;
    O?: string;
}

let players: Players = {};
let board: (string | null)[] = Array(9).fill(null);
let turn: "X" | "O" = "X";
let gameActive: boolean = true;

const winConditions: number[][] = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

function checkWinner(): string | null {
    for (let condition of winConditions) {
        const [a, b, c] = condition;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return board[a];
        }
    }
    if (!board.includes(null)) return "Draw";
    return null;
}

// --- MEJORA: Agregamos logs para ver qué pasa en la terminal ---
io.on('connection', (socket: Socket) => {
    console.log(`📡 Intento de conexión detectado: ${socket.id}`);

    if (!players.X) {
        players.X = socket.id;
        socket.emit("playerRole", "X");
        console.log(`✅ Jugador X asignado a: ${socket.id}`);
    } else if (!players.O) {
        players.O = socket.id;
        socket.emit("playerRole", "O");
        console.log(`✅ Jugador O asignado a: ${socket.id}`);
    } else {
        socket.emit("playerRole", "Spectator");
        console.log(`👀 Espectador conectado: ${socket.id}`);
    }

    // Enviar estado inicial
    socket.emit('updateBoard', { board, turn });

    socket.on('makeMove', (index: number) => {
        const currentPlayerId = turn === "X" ? players.X : players.O;
        
        if (gameActive && currentPlayerId === socket.id && board[index] === null) {
            board[index] = turn;
            console.log(`🕹️ Movimiento de ${turn} en casilla ${index}`);
            
            const winner = checkWinner();
            if (winner) {
                gameActive = false;
                io.emit('gameOver', { winner, board });
            } else {
                turn = (turn === "X") ? "O" : "X";
                io.emit('updateBoard', { board, turn });
            }
        }
    });
    socket.on('resetGame', () => {
    console.log("🔄 Reiniciando partida...");
    
    // 1. Limpiamos el tablero
    board = Array(9).fill(null);
    // 2. Regresamos el turno a la X
    turn = "X";
    // 3. Reactivamos el juego
    gameActive = true;
    
    // 4. LE AVISAMOS A TODOS QUE EL TABLERO ESTÁ LIMPIO
    io.emit('updateBoard', { board, turn });
    console.log("✅ Tablero reseteado para todos los jugadores");
    });

    socket.on('disconnect', () => {
        console.log(`❌ Jugador desconectado: ${socket.id}`);
        if (players.X === socket.id) delete players.X;
        if (players.O === socket.id) delete players.O;
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`🚀 SERVIDOR CORRIENDO EN: ${PORT}`);
    console.log(`Esperando conexiones...`);
});