const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 5e6 });

app.use(express.static(path.join(__dirname, 'public')));

let servers = {};
let users = {};

let translate = null;
try { translate = require('google-translate-api-x'); } catch (e) {}

async function translateText(text) {
    if (!translate) return { textRu: text, textEn: text };
    try {
        const isRu = /[а-яА-ЯЁё]/.test(text);
        const res = await translate(text, { to: isRu ? 'en' : 'ru' });
        return { textRu: isRu ? text : res.text, textEn: isRu ? res.text : text };
    } catch (e) {
        return { textRu: text, textEn: text };
    }
}

io.on('connection', (socket) => {
    users[socket.id] = { id: socket.id, name: 'User_' + socket.id.slice(0, 4), avatar: '' };
    io.emit('users update', Object.values(users));

    socket.on('set profile', ({ name, avatar }) => {
        if (!users[socket.id]) return;
        const clean = (name || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18);
        if (clean.length >= 2) users[socket.id].name = clean;
        if (typeof avatar === 'string') users[socket.id].avatar = avatar;
        io.emit('users update', Object.values(users));
    });

    // Создание сервера по шаблону Discord/Telegram с подтверждением (callback)
    socket.on('create server', ({ name, icon, template }, ack) => {
        if (!name || !name.trim()) return;
        const code = 'nx-' + Math.random().toString(36).substring(2, 6);
        const baseChannels = template === 'gaming'
            ? [{ id: 'ch_1_' + Date.now(), name: 'general' }, { id: 'ch_2_' + Date.now(), name: 'squad-search' }]
            : template === 'work'
            ? [{ id: 'ch_1_' + Date.now(), name: 'announcements' }, { id: 'ch_2_' + Date.now(), name: 'tasks' }]
            : [{ id: 'ch_1_' + Date.now(), name: 'general' }];

        servers[code] = {
            code,
            ownerId: socket.id,
            name: name.trim(),
            icon: icon || '',
            channels: baseChannels,
            members: [socket.id]
        };
        socket.join(code);
        socket.emit('joined server', servers[code]);
        if (typeof ack === 'function') ack(servers[code]);
    });

    socket.on('edit server', ({ code, name, icon }) => {
        const srv = servers[code];
        if (!srv || srv.ownerId !== socket.id) return;
        if (name && name.trim()) srv.name = name.trim();
        if (typeof icon === 'string') srv.icon = icon;
        io.to(code).emit('server updated', srv);
    });

    socket.on('delete server', (code) => {
        const srv = servers[code];
        if (!srv || srv.ownerId !== socket.id) return;
        io.to(code).emit('server deleted', code);
        delete servers[code];
    });

    socket.on('join server', (rawInput) => {
        if (!rawInput) return;
        const match = rawInput.trim().match(/(nx-[a-z0-9]+)/i);
        const code = match ? match[1].toLowerCase() : rawInput.trim().toLowerCase();
        const srv = servers[code];
        if (srv) {
            if (!srv.members.includes(socket.id)) srv.members.push(socket.id);
            socket.join(code);
            socket.emit('joined server', srv);
        } else {
            socket.emit('server error', 'Сервер не найден / Server not found');
        }
    });

    socket.on('create channel', ({ code, channelName }) => {
        const srv = servers[code];
        if (!srv || !channelName || !channelName.trim()) return;
        srv.channels.push({ id: 'ch_' + Date.now(), name: channelName.trim() });
        io.to(code).emit('server updated', srv);
    });

    socket.on('edit channel', ({ code, chId, newName }) => {
        const srv = servers[code];
        if (!srv || srv.ownerId !== socket.id || !newName || !newName.trim()) return;
        const ch = srv.channels.find(c => c.id === chId);
        if (ch) { ch.name = newName.trim(); io.to(code).emit('server updated', srv); }
    });

    socket.on('delete channel', ({ code, chId }) => {
        const srv = servers[code];
        if (!srv || srv.ownerId !== socket.id || srv.channels.length <= 1) return;
        srv.channels = srv.channels.filter(c => c.id !== chId);
        io.to(code).emit('server updated', srv);
    });

    socket.on('chat message', async (data) => {
        const tr = await translateText(data.text);
        data.textRu = tr.textRu;
        data.textEn = tr.textEn;
        data.avatar = users[socket.id]?.avatar || '';
        io.to(data.serverCode).emit('chat message', data);
    });

    socket.on('private message', async ({ toId, text }) => {
            // Создание сервера
    socket.on('create server', (data) => {
        const rawName = typeof data === 'string' ? data : (data && data.name);
        if (!rawName || !rawName.trim()) return;
        const code = 'nx-' + Math.random().toString(36).substring(2, 6);
        servers[code] = {
            code,
            ownerId: socket.id,
            name: rawName.trim(),
            icon: (data && data.icon) || '',
            channels: [{ id: 'ch_' + Date.now(), name: 'general' }],
            members: [socket.id]
        };
        socket.join(code);
        socket.emit('joined server', servers[code]);
    });

    // Редактирование и удаление сервера
    socket.on('edit server', ({ code, name, icon }) => {
        const srv = servers[code];
        if (!srv || srv.ownerId !== socket.id) return;
        if (name && name.trim()) srv.name = name.trim();
        if (typeof icon === 'string') srv.icon = icon;
        io.to(code).emit('server updated', srv);
    });

    socket.on('delete server', (code) => {
        const srv = servers[code];
        if (!srv || srv.ownerId !== socket.id) return;
        io.to(code).emit('server deleted', code);
        delete servers[code];
    });

    // Вход на сервер по коду/ссылке
    socket.on('join server', (rawInput) => {
        if (!rawInput) return;
        const m = rawInput.trim().match(/(nx-[a-z0-9]+)/i);
        const code = m ? m[1].toLowerCase() : rawInput.trim().toLowerCase();
        const srv = servers[code];
        if (srv) {
            if (!srv.members.includes(socket.id)) srv.members.push(socket.id);
            socket.join(code);
            socket.emit('joined server', srv);
        } else {
            socket.emit('server error', 'Сервер не найден');
        }
    });

    // Создание канала и сообщения внутри сервера
    socket.on('create channel', ({ code, name, channelName }) => {
        const srv = servers[code];
        const chTitle = name || channelName;
        if (!srv || !chTitle || !chTitle.trim()) return;
        srv.channels.push({ id: 'ch_' + Date.now(), name: chTitle.trim() });
        io.to(code).emit('server updated', srv);
    });

    socket.on('chat message', async (data) => {
        const room = data.serverCode || data.code;
        if (!room) return;
        try {
            const isRu = /[а-яА-ЯЁё]/.test(data.text);
            const res = await translate(data.text, { to: isRu ? 'en' : 'ru' });
            data.textRu = isRu ? data.text : res.text;
            data.textEn = isRu ? res.text : data.text;
        } catch (e) {
            data.textRu = data.text;
            data.textEn = data.text;
        }
        data.avatar = users[socket.id]?.avatar || '';
        io.to(room).emit('chat message', data);
    });

        const sender = users[socket.id];
        if (!sender || !users[toId] || !text.trim()) return;
        const tr = await translateText(text);
        const payload = { fromId: socket.id, toId, user: sender.name, avatar: sender.avatar || '', textRu: tr.textRu, textEn: tr.textEn };
        io.to(toId).emit('private message', payload);
        socket.emit('private message', payload);
    });

    socket.on('friend request', (targetQuery) => {
        const sender = users[socket.id];
        if (!sender || !targetQuery) return;
        const q = targetQuery.trim().toLowerCase();
        const target = Object.values(users).find(u => u.id !== socket.id && (u.name.toLowerCase() === q || u.id === targetQuery));
        if (target) {
            io.to(target.id).emit('incoming friend request', { fromId: socket.id, fromName: sender.name });
            socket.emit('friend status', { ok: true, targetName: target.name });
        } else {
            socket.emit('friend status', { ok: false });
        }
    });

    socket.on('accept friend', ({ toId }) => {
        if (users[socket.id] && users[toId]) io.to(toId).emit('friend accepted', { friendName: users[socket.id].name });
    });

    socket.on('call user', ({ to, offer, callerName }) => io.to(to).emit('incoming call', { from: socket.id, offer, callerName }));
    socket.on('answer call', ({ to, answer }) => io.to(to).emit('call answered', { from: socket.id, answer }));
    socket.on('ice candidate', ({ to, candidate }) => io.to(to).emit('ice candidate', { from: socket.id, candidate }));
    socket.on('end call', ({ to }) => io.to(to).emit('call ended'));

    socket.on('disconnect', () => {
        delete users[socket.id];
        io.emit('users update', Object.values(users));
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Сервер запущен: http://localhost:' + PORT));
