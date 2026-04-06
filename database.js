class KinomanDB {
    constructor() {
        this.dbName = 'kinomanDB';
        this.dbVersion = 2; // Увеличиваем версию для обновления структуры
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                const oldVersion = event.oldVersion;

                // Создаем хранилища если их нет
                if (!db.objectStoreNames.contains('halls')) {
                    const hallStore = db.createObjectStore('halls', { keyPath: 'id' });
                    hallStore.add({ id: 1, name: 'Стандарт', rows: 7, cols: 6, icon: 'fa-chair' });
                    hallStore.add({ id: 2, name: 'VIP', rows: 4, cols: 6, icon: 'fa-crown' });
                    hallStore.add({ id: 3, name: 'IMAX', rows: 8, cols: 7, icon: 'fa-film' });
                }

                if (!db.objectStoreNames.contains('films')) {
                    db.createObjectStore('films', { keyPath: 'id' });
                } else if (oldVersion < 2) {
                    // Для версии 2 добавляем поле description к существующим фильмам
                    const transaction = event.target.transaction;
                    const filmStore = transaction.objectStore('films');
                    
                    // Открываем курсор для обновления всех фильмов
                    filmStore.openCursor().onsuccess = (event) => {
                        const cursor = event.target.result;
                        if (cursor) {
                            const film = cursor.value;
                            if (!film.description) {
                                film.description = 'Описание фильма отсутствует. Добавьте описание в панели администратора.';
                                cursor.update(film);
                            }
                            cursor.continue();
                        }
                    };
                }

                if (!db.objectStoreNames.contains('sessions')) {
                    db.createObjectStore('sessions', { keyPath: 'id' });
                }

                if (!db.objectStoreNames.contains('bookings')) {
                    db.createObjectStore('bookings', { keyPath: 'id', autoIncrement: true });
                }
            };
        });
    }

    // Получить все залы
    async getAllHalls() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['halls'], 'readonly');
            const store = transaction.objectStore('halls');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Фильмы
    async getAllFilms() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['films'], 'readonly');
            const store = transaction.objectStore('films');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getFilm(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['films'], 'readonly');
            const store = transaction.objectStore('films');
            const request = store.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async addFilm(film) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['films'], 'readwrite');
            const store = transaction.objectStore('films');
            const request = store.add(film);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async updateFilm(film) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['films'], 'readwrite');
            const store = transaction.objectStore('films');
            const request = store.put(film);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async deleteFilm(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['films'], 'readwrite');
            const store = transaction.objectStore('films');
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    // Сеансы
    async getAllSessions() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['sessions'], 'readonly');
            const store = transaction.objectStore('sessions');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getSession(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['sessions'], 'readonly');
            const store = transaction.objectStore('sessions');
            const request = store.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getSessionsByDate(date) {
        const sessions = await this.getAllSessions();
        return sessions.filter(s => s.date === date);
    }

    async getSessionsByFilm(filmId) {
        const sessions = await this.getAllSessions();
        return sessions.filter(s => s.filmId === filmId);
    }

    async addSession(session) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['sessions'], 'readwrite');
            const store = transaction.objectStore('sessions');
            const request = store.add(session);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async deleteSession(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['sessions'], 'readwrite');
            const store = transaction.objectStore('sessions');
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async updateSession(session) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['sessions'], 'readwrite');
            const store = transaction.objectStore('sessions');
            const request = store.put(session);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Бронирования
    async addBooking(booking) {
        // Обновляем bookedSeats в сеансе
        const session = await this.getSession(booking.sessionId);
        if (!session) throw new Error('Сеанс не найден');

        // Создаем объект для быстрого поиска забронированных мест
        if (!session.bookedSeats) session.bookedSeats = {};

        booking.seats.forEach(seat => {
            const key = `${seat.row}_${seat.col}`;
            session.bookedSeats[key] = {
                userId: booking.userId,
                userName: booking.userName,
                bookedAt: new Date().toISOString()
            };
        });

        await this.updateSession(session);

        // Сохраняем бронирование в отдельное хранилище
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['bookings'], 'readwrite');
            const store = transaction.objectStore('bookings');
            const request = store.add({
                ...booking,
                bookedAt: new Date().toISOString()
            });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAvailableSeats(sessionId) {
        const session = await this.getSession(sessionId);
        const halls = await this.getAllHalls();
        const hall = halls.find(h => h.id === session.hallId);

        if (!hall) throw new Error('Зал не найден');

        const seats = [];
        for (let row = 1; row <= hall.rows; row++) {
            for (let col = 1; col <= hall.cols; col++) {
                const key = `${row}_${col}`;
                const isBooked = session.bookedSeats && session.bookedSeats[key];
                const isVip = (hall.id === 2 && (row === 1 || row === hall.rows) && (col >= 2 && col <= hall.cols - 1)) ||
                               (hall.id === 3 && row >= 6 && col >= 3 && col <= 5);

                seats.push({
                    row,
                    col,
                    booked: !!isBooked,
                    vip: isVip,
                    bookingInfo: isBooked ? session.bookedSeats[key] : null
                });
            }
        }

        return seats;
    }

    // Очистка всех данных
    async clearAllData() {
        const stores = ['films', 'sessions', 'bookings'];
        
        for (const storeName of stores) {
            await new Promise((resolve, reject) => {
                const transaction = this.db.transaction([storeName], 'readwrite');
                const store = transaction.objectStore(storeName);
                const request = store.clear();

                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        }
    }
}