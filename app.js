class UserManager {
    constructor() {
        this.currentUser = null;
        this.loadUsers();
    }

    loadUsers() {
        const storedUsers = localStorage.getItem('kinoman_users');
        if (storedUsers) {
            this.users = JSON.parse(storedUsers);
        } else {
            this.users = [
                { id: 1, username: 'admin', password: 'admin123', name: 'Админ', role: 'admin', avatar: 'A' },
                { id: 2, username: 'user', password: 'user123', name: 'Иван Петров', role: 'user', avatar: 'И' }
            ];
            this.saveUsers();
        }
        
        const savedUser = localStorage.getItem('kinotavr_user');
        if (savedUser) {
            try {
                this.currentUser = JSON.parse(savedUser);
            } catch (e) {
                localStorage.removeItem('kinotavr_user');
            }
        }
    }

    saveUsers() {
        localStorage.setItem('kinoman_users', JSON.stringify(this.users));
    }
    
    register(name, username, password) {
        // Проверка на существующего пользователя
        if (this.users.find(u => u.username === username)) {
            return { success: false, message: 'Пользователь с таким логином уже существует' };
        }

        // Создание нового пользователя
        const newUser = {
            id: Date.now() + Math.random(),
            username,
            password,
            name: name || username,
            role: 'user',
            avatar: name ? name.charAt(0).toUpperCase() : username.charAt(0).toUpperCase()
        };

        this.users.push(newUser);
        this.saveUsers();
        
        // Автоматический вход после регистрации
        this.currentUser = { ...newUser };
        delete this.currentUser.password;
        localStorage.setItem('kinotavr_user', JSON.stringify(this.currentUser));
        
        return { success: true, user: this.currentUser };
    }

    login(username, password) {
        const user = this.users.find(u => u.username === username && u.password === password);
        if (user) {
            this.currentUser = { ...user };
            delete this.currentUser.password;
            localStorage.setItem('kinotavr_user', JSON.stringify(this.currentUser));
            return true;
        }
        return false;
    }

    logout() {
        this.currentUser = null;
        localStorage.removeItem('kinotavr_user');
    }

    getCurrentUser() {
        return this.currentUser;
    }

    isAdmin() {
        return this.currentUser?.role === 'admin';
    }

    isAuthenticated() {
        return this.currentUser !== null;
    }
}

const App = {
    db: null,
    userManager: new UserManager(),
    currentDate: null,
    currentSessionId: null,
    posterFile: null,
    posterDataUrl: null,
    currentEditingFilm: null, // Для редактирования фильма

    async init() {
        try {
            const today = new Date();
            this.currentDate = today.toISOString().split('T')[0];
            
            const sessionDateInput = document.getElementById('session-date');
            if (sessionDateInput) {
                sessionDateInput.value = this.currentDate;
            }

            this.db = new KinomanDB();
            await this.db.init();

            const films = await this.db.getAllFilms();
            if (films.length === 0) {
                await this.initDemoData();
                this.showNotification('Демо-данные загружены', 'success');
            }

            await this.loadAllData();
            this.initEventListeners();
            this.updateUserInterface();

        } catch (error) {
            console.error('Ошибка инициализации:', error);
            this.showNotification('Ошибка загрузки данных', 'error');
        }
    },

    // Обновленный метод для демо-данных с описаниями
    async initDemoData() {
        await this.db.clearAllData();

        const films = [
            { 
                id: 'f1', 
                title: 'Дюна: Часть вторая', 
                duration: 166, 
                genre: '👽 Фантастика', 
                rating: 8.4, 
                poster: null,
                description: 'Пол Экхарт, герцог Арракиса, продолжает свой путь мести против дома Харконненов. На пустынной планете он находит союзников среди фрименов и готовится к решающей битве за будущее вселенной.'
            },
            { 
                id: 'f2', 
                title: 'Головоломка 2', 
                duration: 100, 
                genre: '🤣 Комедия', 
                rating: 8.1, 
                poster: null,
                description: 'Новые эмоции поселяются в голове Райли, которая уже стала подростком. Тревога, Зависть, Смущение и Тоска пытаются найти общий язык с привычными Радостью, Печалью, Гневом и Страхом.'
            },
            { 
                id: 'f3', 
                title: 'Мастер и Маргарита', 
                duration: 157, 
                genre: '🎭 Драма', 
                rating: 7.9, 
                poster: null,
                description: 'В Москву 1930-х годов прибывает загадочный иностранец Воланд, который оказывается Сатаной. Вместе со своей свитой он устраивает череду мистических событий, проверяя москвичей на прочность.'
            },
            { 
                id: 'f4', 
                title: 'Бэтмен', 
                duration: 176, 
                genre: '🎬 Боевик', 
                rating: 7.8, 
                poster: null,
                description: 'На втором году борьбы с преступностью Бэтмен погружается в темные круги Готэма, расследуя серию жестоких убийств высокопоставленных чиновников, совершенных загадочным Загадочником.'
            }
        ];

        for (const film of films) {
            await this.db.addFilm(film);
        }

        // Генерируем даты от сегодня
        const today = new Date();
        const dates = [];
        for (let i = 0; i < 7; i++) {
            const date = new Date(today);
            date.setDate(today.getDate() + i);
            dates.push(date.toISOString().split('T')[0]);
        }

        const sessions = [
            { filmId: 'f1', date: dates[0], time: '18:30', hallId: 1, price: 450, bookedSeats: {} },
            { filmId: 'f1', date: dates[0], time: '21:00', hallId: 3, price: 650, bookedSeats: {} },
            { filmId: 'f2', date: dates[0], time: '17:15', hallId: 1, price: 400, bookedSeats: {} },
            { filmId: 'f3', date: dates[0], time: '20:00', hallId: 2, price: 550, bookedSeats: {} },
            { filmId: 'f2', date: dates[1], time: '19:45', hallId: 2, price: 700, bookedSeats: {} },
            { filmId: 'f4', date: dates[1], time: '22:15', hallId: 1, price: 500, bookedSeats: {} },
            { filmId: 'f4', date: dates[1], time: '19:30', hallId: 3, price: 600, bookedSeats: {} },
            { filmId: 'f3', date: dates[2], time: '20:00', hallId: 3, price: 550, bookedSeats: {} },
            { filmId: 'f1', date: dates[2], time: '18:30', hallId: 1, price: 450, bookedSeats: {} },
            { filmId: 'f2', date: dates[3], time: '17:15', hallId: 1, price: 400, bookedSeats: {} },
            { filmId: 'f4', date: dates[3], time: '21:00', hallId: 2, price: 650, bookedSeats: {} }
        ];

        for (const session of sessions) {
            await this.db.addSession({
                id: 'sess_' + Date.now() + Math.random(),
                ...session
            });
        }
    },

    async loadAllData() {
        await Promise.all([
            this.renderAfisha(),
            this.renderDateSelector(),
            this.renderHallFilters(),
            this.renderAdminLists()
        ]);
    },

    // Новый метод для отображения информации о фильме
    async showFilmInfo(filmId) {
        try {
            const film = await this.db.getFilm(filmId);
            if (!film) return;

            // Заполняем модальное окно
            document.getElementById('film-modal-title').textContent = film.title;
            document.getElementById('film-modal-rating').innerHTML = `<i class="fas fa-star"></i> ${film.rating}`;
            document.getElementById('film-modal-duration').innerHTML = `<i class="far fa-clock"></i> ${film.duration} мин`;
            document.getElementById('film-modal-genre').innerHTML = `<i class="fas fa-tag"></i> ${film.genre}`;
            
            // Постер
            const posterImg = document.getElementById('film-modal-poster');
            if (film.poster) {
                posterImg.src = film.poster;
            } else {
                posterImg.src = `https://via.placeholder.com/400x600/1e232b/ff6b6b?text=${encodeURIComponent(film.title)}`;
            }
            
            // Описание
            document.getElementById('film-modal-description').textContent = 
                film.description || 'Описание фильма отсутствует.';

            // Показываем модальное окно
            document.getElementById('film-info-modal').classList.add('active');
        } catch (error) {
            console.error('Ошибка загрузки информации о фильме:', error);
            this.showNotification('Ошибка загрузки информации', 'error');
        }
    },

    // Метод для открытия редактора фильма (для админа)
    async openFilmEditor(filmId = null) {
        if (!this.userManager.isAdmin()) {
            this.showNotification('Доступ запрещён', 'error');
            return;
        }

        if (filmId) {
            // Редактирование существующего фильма
            this.currentEditingFilm = await this.db.getFilm(filmId);
            
            document.getElementById('edit-film-title').value = this.currentEditingFilm.title || '';
            document.getElementById('edit-film-duration').value = this.currentEditingFilm.duration || '';
            
            // Устанавливаем жанр
            const genreSelect = document.getElementById('edit-film-genre');
            for (let i = 0; i < genreSelect.options.length; i++) {
                if (genreSelect.options[i].text === this.currentEditingFilm.genre) {
                    genreSelect.selectedIndex = i;
                    break;
                }
            }
            
            document.getElementById('edit-film-rating').value = this.currentEditingFilm.rating || '';
            document.getElementById('edit-film-description').value = this.currentEditingFilm.description || '';
            document.getElementById('edit-upload-filename').textContent = 'Текущий постер сохранен';
            
            document.getElementById('edit-film-modal-title').innerHTML = '<i class="fas fa-edit"></i> Редактировать фильм';
        } else {
            // Новый фильм
            this.currentEditingFilm = null;
            document.getElementById('edit-film-title').value = '';
            document.getElementById('edit-film-duration').value = '';
            document.getElementById('edit-film-genre').selectedIndex = 0;
            document.getElementById('edit-film-rating').value = '';
            document.getElementById('edit-film-description').value = '';
            document.getElementById('edit-upload-filename').textContent = 'Файл не выбран';
            
            document.getElementById('edit-film-modal-title').innerHTML = '<i class="fas fa-plus-circle"></i> Добавить фильм';
        }
        
        document.getElementById('edit-film-modal').classList.add('active');
    },

    // Метод для сохранения фильма (добавление/редактирование)
    async saveFilm() {
        if (!this.userManager.isAdmin()) {
            this.showNotification('Доступ запрещён', 'error');
            return;
        }

        const title = document.getElementById('edit-film-title').value.trim();
        const duration = parseInt(document.getElementById('edit-film-duration').value);
        const genreSelect = document.getElementById('edit-film-genre');
        const genre = genreSelect.options[genreSelect.selectedIndex].text;
        const rating = parseFloat(document.getElementById('edit-film-rating').value) || 7.0;
        const description = document.getElementById('edit-film-description').value.trim();

        if (!title || !duration) {
            this.showNotification('Заполните название и длительность', 'error');
            return;
        }

        try {
            let film;
            
            if (this.currentEditingFilm) {
                // Обновление существующего фильма
                film = { ...this.currentEditingFilm };
                film.title = title;
                film.duration = duration;
                film.genre = genre;
                film.rating = rating;
                film.description = description;
                
                if (this.posterDataUrl) {
                    film.poster = this.posterDataUrl;
                }
                
                await this.db.updateFilm(film);
                this.showNotification('Фильм обновлен!', 'success');
            } else {
                // Добавление нового фильма
                film = {
                    id: 'film_' + Date.now(),
                    title,
                    duration,
                    genre,
                    rating,
                    description,
                    poster: this.posterDataUrl || null
                };
                
                await this.db.addFilm(film);
                this.showNotification('Фильм добавлен!', 'success');
            }

            // Очищаем и закрываем
            document.getElementById('edit-film-modal').classList.remove('active');
            document.getElementById('edit-film-poster-upload').value = '';
            this.posterDataUrl = null;
            this.currentEditingFilm = null;
            
            // Обновляем списки
            await this.loadAllData();

        } catch (error) {
            console.error('Ошибка сохранения фильма:', error);
            this.showNotification('Ошибка при сохранении', 'error');
        }
    },

    async renderAfisha() {
        const container = document.getElementById('afisha-movies-grid');
        
        try {
            const sessions = await this.db.getSessionsByDate(this.currentDate);
            const allFilms = await this.db.getAllFilms();
            const activeHallFilter = document.querySelector('.hall-filter.active')?.dataset.hall || 'all';
            
            let filteredSessions = sessions;
            if (activeHallFilter !== 'all') {
                filteredSessions = sessions.filter(s => s.hallId == activeHallFilter);
            }

            const sessionsByFilm = {};
            filteredSessions.forEach(s => {
                if (!sessionsByFilm[s.filmId]) sessionsByFilm[s.filmId] = [];
                sessionsByFilm[s.filmId].push(s);
            });

            const filmsWithSessions = allFilms.filter(f => sessionsByFilm[f.id]);

            if (filmsWithSessions.length === 0) {
                container.innerHTML = `
                    <div class="no-sessions">
                        <i class="fas fa-film" style="font-size: 48px; margin-bottom: 16px;"></i>
                        <h3>Нет сеансов на выбранную дату</h3>
                    </div>
                `;
                return;
            }

            let html = '';
            
            for (const film of filmsWithSessions) {
                const filmSessions = sessionsByFilm[film.id];
                
                const sessionsByHall = {};
                filmSessions.forEach(s => {
                    if (!sessionsByHall[s.hallId]) sessionsByHall[s.hallId] = [];
                    sessionsByHall[s.hallId].push(s);
                });

                html += `
                    <div class="movie-card" data-film-id="${film.id}">
                        <div class="movie-poster" onclick="App.showFilmInfo('${film.id}')" style="cursor: pointer;">
                            ${film.poster 
                                ? `<img src="${film.poster}" alt="${film.title}">` 
                                : `<img src="https://via.placeholder.com/320x380/1e232b/ff6b6b?text=${encodeURIComponent(film.title)}">`
                            }
                            <div class="movie-rating">
                                <i class="fas fa-star"></i> ${film.rating}
                            </div>
                        </div>
                        <div class="movie-info">
                            <div class="movie-title">${film.title}</div>
                            <div class="movie-meta">
                                <span><i class="far fa-clock"></i> ${film.duration} мин</span>
                                <span>${film.genre}</span>
                            </div>
                `;

                for (const [hallId, sessions] of Object.entries(sessionsByHall)) {
                    const halls = await this.db.getAllHalls();
                    const hall = halls.find(h => h.id == hallId);
                    
                    html += `
                        <div class="hall-label">
                            <i class="fas ${hall.icon}"></i> Зал ${hallId} · ${hall.name}
                        </div>
                        <div class="time-buttons">
                    `;

                    sessions.sort((a, b) => a.time.localeCompare(b.time)).forEach(s => {
                        const hallConfig = halls.find(h => h.id == s.hallId);
                        const totalSeats = hallConfig.rows * hallConfig.cols;
                        const bookedSeats = Object.keys(s.bookedSeats || {}).length;
                        const freeSeats = totalSeats - bookedSeats;
                        
                        html += `
                            <button class="time-btn" data-session-id="${s.id}">
                                <span>${s.time}</span>
                                <span class="price">${s.price} ₽</span>
                                <span class="free">${freeSeats}</span>
                            </button>
                        `;
                    });

                    html += `</div>`;
                }

                // Добавляем кнопку редактирования для админа
                if (this.userManager.isAdmin()) {
                    html += `
                        <div style="margin-top: 16px; display: flex; gap: 8px;">
                            <button class="btn-small" onclick="App.openFilmEditor('${film.id}')" style="padding: 8px 16px;">
                                <i class="fas fa-edit"></i> Редактировать
                            </button>
                        </div>
                    `;
                }

                html += `</div></div>`;
            }

            container.innerHTML = html;
            
            // Обновляем заголовок с датой
            const dateTitle = document.getElementById('current-date-title');
            const dateObj = new Date(this.currentDate + 'T12:00:00');
            const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
            
            const today = new Date().toISOString().split('T')[0];
            if (this.currentDate === today) {
                dateTitle.textContent = `Сегодня, ${dateObj.getDate()} ${months[dateObj.getMonth()]}`;
            } else {
                dateTitle.textContent = `${dateObj.getDate()} ${months[dateObj.getMonth()]}, ${dateObj.toLocaleDateString('ru-RU', { weekday: 'short' })}`;
            }

        } catch (error) {
            console.error('Ошибка рендеринга афиши:', error);
            container.innerHTML = '<div class="no-sessions">Ошибка загрузки</div>';
        }
    },

    async renderDateSelector() {
        const container = document.getElementById('date-selector');
        
        // Генерируем даты от текущей
        const today = new Date();
        const dates = [];
        for (let i = 0; i < 7; i++) {
            const date = new Date(today);
            date.setDate(today.getDate() + i);
            dates.push(date.toISOString().split('T')[0]);
        }

        const months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
        const days = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

        container.innerHTML = dates.map((dateStr, index) => {
            const date = new Date(dateStr + 'T12:00:00');
            const day = date.getDate();
            const month = months[date.getMonth()];
            const dayName = days[date.getDay()];
            const isActive = dateStr === this.currentDate ? 'active' : '';
            
            let buttonText = '';
            if (index === 0) {
                buttonText = `Сегодня, ${day} ${month}`;
            } else if (index === 1) {
                buttonText = `Завтра, ${day} ${month}`;
            } else {
                buttonText = `${day} ${month}, ${dayName}`;
            }
            
            return `
                <button class="date-btn ${isActive}" data-date="${dateStr}">
                    ${buttonText}
                </button>
            `;
        }).join('');
    },

    async renderHallFilters() {
        const container = document.getElementById('hall-filters');
        
        const halls = await this.db.getAllHalls();
        
        container.innerHTML = `
            <div class="hall-filter active" data-hall="all">
                <i class="fas fa-film"></i> Все залы
            </div>
            ${halls.map(hall => `
                <div class="hall-filter" data-hall="${hall.id}">
                    <i class="fas ${hall.icon}"></i> Зал ${hall.id} · ${hall.name}
                </div>
            `).join('')}
        `;
    },

    async renderAdminLists() {
        if (!this.userManager.isAdmin()) return;

        const films = await this.db.getAllFilms();
        const filmSelect = document.getElementById('session-film-select');
        filmSelect.innerHTML = '<option value="">— Выберите фильм —</option>';
        films.forEach(f => {
            filmSelect.innerHTML += `<option value="${f.id}">${f.title}</option>`;
        });

        const filmsList = document.getElementById('admin-films-list');
        filmsList.innerHTML = films.map(film => `
            <div class="admin-films-item">
                <span>
                    <strong>${film.title}</strong> (${film.duration} мин, ${film.genre})
                    <div style="font-size: 12px; color: #9ca3af; margin-top: 4px;">
                        ${film.description ? film.description.substring(0, 50) + '...' : 'Нет описания'}
                    </div>
                </span>
                <div style="display: flex; gap: 8px;">
                    <button onclick="App.openFilmEditor('${film.id}')" style="background: #2f3540;">
                        <i class="fas fa-edit"></i> Ред.
                    </button>
                    <button onclick="App.deleteFilm('${film.id}')" style="background: #ef4444;">
                        <i class="fas fa-trash"></i> Удал.
                    </button>
                </div>
            </div>
        `).join('');

        const sessions = await this.db.getAllSessions();
        const sessionsList = document.getElementById('admin-sessions-list');
        
        if (sessions.length === 0) {
            sessionsList.innerHTML = '<p>Нет сеансов</p>';
            return;
        }

        let sessionsHtml = '';
        for (const session of sessions) {
            const film = films.find(f => f.id === session.filmId);
            sessionsHtml += `
                <div class="admin-sessions-item">
                    <span>${film?.title || 'Неизвестный фильм'} — ${session.date} ${session.time}, Зал ${session.hallId}, ${session.price}₽</span>
                    <button onclick="App.deleteSession('${session.id}')">Удалить</button>
                </div>
            `;
        }
        sessionsList.innerHTML = sessionsHtml;
    },

    async deleteFilm(id) {
        if (!this.userManager.isAdmin()) return;
        
        if (confirm('Удалить фильм? Все связанные сеансы также будут удалены.')) {
            try {
                const sessions = await this.db.getSessionsByFilm(id);
                for (const session of sessions) {
                    await this.db.deleteSession(session.id);
                }
                
                await this.db.deleteFilm(id);
                await this.loadAllData();
                this.showNotification('Фильм удален', 'success');
            } catch (error) {
                this.showNotification('Ошибка удаления', 'error');
            }
        }
    },

    async deleteSession(id) {
        if (!this.userManager.isAdmin()) return;
        
        if (confirm('Удалить сеанс?')) {
            try {
                await this.db.deleteSession(id);
                await this.loadAllData();
                this.showNotification('Сеанс удален', 'success');
            } catch (error) {
                this.showNotification('Ошибка удаления', 'error');
            }
        }
    },

    async loadHallForSession(sessionId) {
        try {
            const session = await this.db.getSession(sessionId);
            const film = await this.db.getFilm(session.filmId);
            const halls = await this.db.getAllHalls();
            const hall = halls.find(h => h.id === session.hallId);

            document.getElementById('modal-film-title').textContent = film.title;
            document.getElementById('modal-hall-name').textContent = `Зал ${session.hallId} · ${hall.name}`;
            
            // Форматируем дату для отображения
            const dateObj = new Date(session.date + 'T12:00:00');
            const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
            document.getElementById('modal-date').textContent = `${dateObj.getDate()} ${months[dateObj.getMonth()]}`;
            
            document.getElementById('modal-time').textContent = session.time;
            document.getElementById('modal-price').textContent = `${session.price} ₽`;

            const seats = await this.db.getAvailableSeats(sessionId);
            const seatsContainer = document.getElementById('seats-container');
            
            let seatsHtml = '';
            const seatsByRow = {};

            seats.forEach(seat => {
                if (!seatsByRow[seat.row]) seatsByRow[seat.row] = [];
                seatsByRow[seat.row].push(seat);
            });

            for (let r = 1; r <= hall.rows; r++) {
                seatsHtml += '<div class="seat-row">';
                seatsHtml += `<div class="row-label">ряд ${r}</div>`;
                
                for (let c = 1; c <= hall.cols; c++) {
                    const seat = seats.find(s => s.row === r && s.col === c);
                    let seatClass = 'seat';
                    
                    if (seat.booked) seatClass += ' booked';
                    if (seat.vip) seatClass += ' vip';
                    
                    seatsHtml += `<div class="${seatClass}" data-row="${r}" data-col="${c}" data-price="${session.price}">${c}</div>`;
                }
                
                seatsHtml += '</div>';
            }

            seatsContainer.innerHTML = seatsHtml;
            this.currentSessionId = sessionId;
            
            document.getElementById('selected-count').textContent = '0';
            document.getElementById('total-amount').textContent = '0';

        } catch (error) {
            console.error('Ошибка загрузки зала:', error);
            this.showNotification('Ошибка загрузки схемы зала', 'error');
        }
    },

    async bookSeats() {
        if (!this.userManager.isAuthenticated()) {
            this.showNotification('Необходимо войти в аккаунт для бронирования', 'error');
            document.getElementById('auth-modal').classList.add('active');
            return;
        }

        const selected = document.querySelectorAll('#seats-container .seat.selected');
        if (selected.length === 0) {
            this.showNotification('Выберите места для бронирования', 'error');
            return;
        }

        try {
            const seats = Array.from(selected).map(seat => ({
                row: seat.dataset.row,
                col: seat.dataset.col
            }));

            const user = this.userManager.getCurrentUser();
            
            const booking = {
                sessionId: this.currentSessionId,
                seats: seats,
                userId: user.id,
                userName: user.name,
                totalPrice: parseInt(document.getElementById('total-amount').textContent)
            };

            await this.db.addBooking(booking);
            
            this.showNotification(`✅ Забронировано ${seats.length} мест!`, 'success');
            
            document.getElementById('booking-modal').classList.remove('active');
            await this.renderAfisha();

        } catch (error) {
            console.error('Ошибка бронирования:', error);
            this.showNotification('Ошибка при бронировании', 'error');
        }
    },

    showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i>
            ${message}
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    },

    updateUserInterface() {
        const userMenu = document.getElementById('user-menu');
        const adminNavLink = document.getElementById('admin-nav-link');
        const currentUser = this.userManager.getCurrentUser();

        if (currentUser) {
            userMenu.innerHTML = `
                <div class="user-info">
                    <div class="user-avatar">${currentUser.avatar}</div>
                    <span class="user-name">${currentUser.name}</span>
                    ${currentUser.role === 'admin' ? '<span class="user-role">Админ</span>' : ''}
                </div>
                <button class="logout-btn" id="logout-btn">
                    <i class="fas fa-sign-out-alt"></i> Выйти
                </button>
            `;

            if (currentUser.role === 'admin') {
                adminNavLink.style.display = 'block';
                
                const activeSection = document.querySelector('.section.active')?.id;
                if (activeSection === 'section-admin' && !this.userManager.isAdmin()) {
                    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                    document.querySelector('[data-section="afisha"]').classList.add('active');
                    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
                    document.getElementById('section-afisha').classList.add('active');
                }
            } else {
                adminNavLink.style.display = 'none';
                if (document.getElementById('section-admin').classList.contains('active')) {
                    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                    document.querySelector('[data-section="afisha"]').classList.add('active');
                    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
                    document.getElementById('section-afisha').classList.add('active');
                }
            }

            document.getElementById('logout-btn')?.addEventListener('click', () => {
                this.userManager.logout();
                this.updateUserInterface();
                this.showNotification('Вы вышли из аккаунта');
                this.renderAfisha();
            });

        } else {
            userMenu.innerHTML = `
                <button class="login-btn" id="show-login-btn">
                    <i class="fas fa-sign-in-alt"></i> Войти
                </button>
            `;
            adminNavLink.style.display = 'none';
            
            document.getElementById('show-login-btn')?.addEventListener('click', () => {
                document.getElementById('auth-modal').classList.add('active');
            });
        }
    },

    initEventListeners() {
        // Навигация
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                const section = e.target.dataset.section;
                
                document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                e.target.classList.add('active');
                
                document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
                document.getElementById(`section-${section}`).classList.add('active');
                
                if (section === 'afisha') {
                    this.renderAfisha();
                }
                if (section === 'admin') {
                    this.renderAdminLists();
                }
            });
        });

        // Фильтры по датам
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('date-btn')) {
                document.querySelectorAll('.date-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                
                this.currentDate = e.target.dataset.date;
                this.renderAfisha();
            }
        });

        // Фильтры по залам
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('hall-filter') || e.target.closest('.hall-filter')) {
                const filter = e.target.classList.contains('hall-filter') ? e.target : e.target.closest('.hall-filter');
                
                document.querySelectorAll('.hall-filter').forEach(f => f.classList.remove('active'));
                filter.classList.add('active');
                
                this.renderAfisha();
            }
        });

        // Открытие модалки при клике на сеанс
        document.addEventListener('click', (e) => {
            const timeBtn = e.target.closest('.time-btn');
            if (timeBtn && timeBtn.dataset.sessionId) {
                this.loadHallForSession(timeBtn.dataset.sessionId);
                document.getElementById('booking-modal').classList.add('active');
            }
        });

        // Закрыть модалку выбора мест
        document.getElementById('close-modal').addEventListener('click', () => {
            document.getElementById('booking-modal').classList.remove('active');
        });

        // Закрыть модалку информации о фильме
        document.getElementById('close-film-modal').addEventListener('click', () => {
            document.getElementById('film-info-modal').classList.remove('active');
        });

        // Закрыть модалку редактирования фильма
        document.getElementById('close-edit-modal').addEventListener('click', () => {
            document.getElementById('edit-film-modal').classList.remove('active');
            this.posterDataUrl = null;
            this.currentEditingFilm = null;
        });

        window.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                e.target.classList.remove('active');
            }
            if (e.target.classList.contains('auth-modal')) {
                e.target.classList.remove('active');
            }
        });

        // Выбор места
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('seat') && !e.target.classList.contains('booked')) {
                e.target.classList.toggle('selected');
                
                const selected = document.querySelectorAll('#seats-container .seat.selected');
                document.getElementById('selected-count').textContent = selected.length;
                
                let total = 0;
                selected.forEach(seat => {
                    total += parseInt(seat.dataset.price || 0);
                });
                document.getElementById('total-amount').textContent = total;
            }
        });

        // Бронирование
        document.getElementById('book-seats-btn').addEventListener('click', () => {
            this.bookSeats();
        });

        // Закрыть модалку входа
        document.getElementById('close-auth').addEventListener('click', () => {
            document.getElementById('auth-modal').classList.remove('active');
        });

        // Переключение табов в модалке
        document.querySelectorAll('.auth-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const targetForm = tab.dataset.authTab;
                
                document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                
                document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
                document.getElementById(`${targetForm}-form`).classList.add('active');
            });
        });

        // Вход в аккаунт
        document.getElementById('login-btn').addEventListener('click', () => {
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;

            if (this.userManager.login(username, password)) {
                document.getElementById('auth-modal').classList.remove('active');
                this.updateUserInterface();
                this.showNotification('Вход выполнен успешно!');
                
                if (this.userManager.isAdmin()) {
                    document.getElementById('admin-nav-link').style.display = 'block';
                }
                
                this.renderAfisha();
            } else {
                this.showNotification('Неверный логин или пароль', 'error');
            }
        });

        // Регистрация
        document.getElementById('register-btn').addEventListener('click', () => {
            const name = document.getElementById('register-name').value.trim();
            const username = document.getElementById('register-username').value.trim();
            const password = document.getElementById('register-password').value;

            if (!username || !password) {
                this.showNotification('Заполните логин и пароль', 'error');
                return;
            }

            const result = this.userManager.register(name, username, password);
            
            if (result.success) {
                document.getElementById('auth-modal').classList.remove('active');
                this.updateUserInterface();
                this.showNotification('Регистрация успешна! Добро пожаловать!');
                
                document.getElementById('register-name').value = '';
                document.getElementById('register-username').value = '';
                document.getElementById('register-password').value = '';
                
                this.renderAfisha();
            } else {
                this.showNotification(result.message, 'error');
            }
        });

        // Загрузка постера для добавления фильма (старая форма больше не используется, но оставим для совместимости)
        document.getElementById('film-poster-upload')?.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.posterFile = file;
                document.getElementById('upload-filename').textContent = file.name;
                
                const reader = new FileReader();
                reader.onload = (event) => {
                    this.posterDataUrl = event.target.result;
                };
                reader.readAsDataURL(file);
            }
        });

        // Загрузка постера для редактирования фильма
        document.getElementById('edit-film-poster-upload').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                document.getElementById('edit-upload-filename').textContent = file.name;
                
                const reader = new FileReader();
                reader.onload = (event) => {
                    this.posterDataUrl = event.target.result;
                };
                reader.readAsDataURL(file);
            }
        });

        // Кнопка добавления фильма (открывает модалку)
        document.getElementById('add-film-btn').addEventListener('click', () => {
            this.openFilmEditor();
        });

        // Кнопка сохранения фильма в модалке редактирования
        document.getElementById('save-film-btn').addEventListener('click', () => {
            this.saveFilm();
        });

        // Создание сеанса (только для админа)
        document.getElementById('add-session-btn').addEventListener('click', async () => {
            if (!this.userManager.isAdmin()) {
                this.showNotification('Доступ запрещён', 'error');
                return;
            }

            const filmId = document.getElementById('session-film-select').value;
            const date = document.getElementById('session-date').value;
            const time = document.getElementById('session-time').value;
            const hallId = parseInt(document.getElementById('session-hall-select').value);
            const price = parseInt(document.getElementById('session-price').value);

            if (!filmId || !date || !time || !hallId || !price) {
                this.showNotification('Заполните все поля', 'error');
                return;
            }

            try {
                await this.db.addSession({
                    id: 'sess_' + Date.now(),
                    filmId,
                    date,
                    time,
                    hallId,
                    price,
                    bookedSeats: {}
                });

                this.showNotification('Сеанс создан!', 'success');
                await this.loadAllData();

            } catch (error) {
                this.showNotification('Ошибка при создании сеанса', 'error');
            }
        });

        // Сброс данных (только для админа)
        document.getElementById('reset-data-btn').addEventListener('click', async () => {
            if (!this.userManager.isAdmin()) {
                this.showNotification('Доступ запрещён', 'error');
                return;
            }

            if (confirm('Восстановить демо-данные? Все текущие изменения будут потеряны.')) {
                try {
                    await this.initDemoData();
                    await this.loadAllData();
                    this.showNotification('Данные восстановлены', 'success');
                } catch (error) {
                    this.showNotification('Ошибка при сбросе данных', 'error');
                }
            }
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
    window.App = App;
});