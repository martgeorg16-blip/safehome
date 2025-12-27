const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Демо данные в памяти (БЕЗ MongoDB)
const demoUsers = {
  'owner@safehome.com': { 
    name: 'Алексей Петров (Владелец)', 
    role: 'owner', 
    avatar: '👑',
    password: 'password123',
    homeId: 'demo-home-1'
  },
  'family@safehome.com': { 
    name: 'Мария Иванова (Семья)', 
    role: 'family', 
    avatar: '👨‍👩‍👧‍👦',
    password: 'password123',
    homeId: 'demo-home-1'
  },
  'guest@safehome.com': { 
    name: 'Гость', 
    role: 'guest', 
    avatar: '👤',
    password: 'password123',
    homeId: 'demo-home-1'
  }
};

let sensors = [
  { id: '1', name: '🌡️ Температура', type: 'temperature', value: 22, unit: '°C', status: 'normal', location: 'Гостиная', homeId: 'demo-home-1' },
  { id: '2', name: '💧 Влажность', type: 'humidity', value: 45, unit: '%', status: 'normal', location: 'Гостиная', homeId: 'demo-home-1' },
  { id: '3', name: '🔥 Дым', type: 'smoke', value: 0, unit: 'ppm', status: 'normal', location: 'Кухня', homeId: 'demo-home-1' },
  { id: '4', name: '⛽ Газ', type: 'gas', value: 0, unit: 'ppm', status: 'normal', location: 'Кухня', homeId: 'demo-home-1' },
  { id: '5', name: '💦 Датчик воды', type: 'water', value: 0, unit: 'leak', status: 'normal', location: 'Ванная', homeId: 'demo-home-1' },
  { id: '6', name: '⚡ Энергопотребление', type: 'power', value: 1.2, unit: 'kW', status: 'normal', location: 'Прихожая', homeId: 'demo-home-1' }
];

// API Routes
app.post('/api/auth/login', (req, res) => {
  const { email, password, role } = req.body;
  
  const user = demoUsers[email];
  
  if (user && user.password === password) {
    res.json({
      user: {
        id: email,
        name: user.name,
        email: email,
        role: user.role,
        avatar: user.avatar,
        homeId: user.homeId
      },
      token: 'demo-token-' + Date.now()
    });
  } else {
    res.status(401).json({ error: 'Неверный email или пароль' });
  }
});

app.get('/api/sensors', (req, res) => {
  res.json(sensors);
});

app.put('/api/sensors/:id', (req, res) => {
  const sensorId = req.params.id;
  const { value, status } = req.body;
  
  const sensorIndex = sensors.findIndex(s => s.id === sensorId);
  if (sensorIndex !== -1) {
    sensors[sensorIndex] = {
      ...sensors[sensorIndex],
      value,
      status,
      lastUpdated: new Date()
    };
    res.json(sensors[sensorIndex]);
  } else {
    res.status(404).json({ error: 'Датчик не найден' });
  }
});

// Socket.io для реального времени
io.on('connection', (socket) => {
  console.log('🔌 Пользователь подключен:', socket.id);

  socket.on('join-home', (homeId) => {
    socket.join(homeId);
    console.log(`🏠 Пользователь ${socket.id} присоединился к дому ${homeId}`);
  });

  socket.on('sensor-update', (data) => {
    // Обновляем датчик в памяти
    const sensorIndex = sensors.findIndex(s => s.id === data.sensorId);
    if (sensorIndex !== -1) {
      sensors[sensorIndex].value = data.value;
      sensors[sensorIndex].status = data.status;
    }

    // Отправляем обновление всем подключенным клиентам
    io.to(data.homeId).emit('sensor-data', data);
    
    // Если статус критический - создаем оповещение
    if (data.status === 'critical') {
      io.to(data.homeId).emit('alert', {
        type: 'critical',
        message: `Критическое состояние: ${data.sensorName} - ${data.value}${data.unit}`,
        timestamp: new Date()
      });
    }
  });

  socket.on('disconnect', () => {
    console.log('🔌 Пользователь отключен:', socket.id);
  });
});

// Запуск сервера
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  console.log(`📱 Откройте http://localhost:${PORT} в браузере`);
  console.log('✅ Демо данные загружены в память');
  console.log('🔑 Демо аккаунты:');
  console.log('   Владелец: owner@safehome.com / password123');
  console.log('   Семья:    family@safehome.com / password123');
  console.log('   Гость:    guest@safehome.com / password123');
});