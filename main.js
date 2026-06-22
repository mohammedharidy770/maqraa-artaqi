// main.js — مَقْرَأَةُ ارْتَقِ
// الملف المشترك لإدارة البيانات بين جميع صفحات الموقع
// ============================================================

(function() {
    'use strict';

    // ==================== CONSTANTS ====================
    const STORAGE_PREFIX = 'artaqi_';
    const TOTAL_FACES = 48;
    const TARGET_PER_FACE = 33;
    const TOTAL_AYAHS = 286;

    // ==================== DATA MANAGER ====================
    const DataManager = {
        // Read
        get(key, defaultValue = null) {
            try {
                const data = localStorage.getItem(STORAGE_PREFIX + key);
                return data !== null ? JSON.parse(data) : defaultValue;
            } catch (e) {
                console.warn('DataManager.get failed:', e);
                return defaultValue;
            }
        },

        // Write + trigger sync
        set(key, value) {
            try {
                localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
                // Notify other pages
                SyncManager.notify(key, value);
            } catch (e) {
                console.warn('DataManager.set failed:', e);
            }
        },

        // Remove
        remove(key) {
            localStorage.removeItem(STORAGE_PREFIX + key);
        },

        // Check if key exists
        has(key) {
            return localStorage.getItem(STORAGE_PREFIX + key) !== null;
        },

        // Get all keys with prefix
        keys() {
            const result = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith(STORAGE_PREFIX)) {
                    result.push(key.replace(STORAGE_PREFIX, ''));
                }
            }
            return result;
        },

        // Clear all app data
        clearAll() {
            const toRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith(STORAGE_PREFIX)) {
                    toRemove.push(key);
                }
            }
            toRemove.forEach(key => localStorage.removeItem(key));
        }
    };

    // ==================== STATS ENGINE ====================
    const StatsEngine = {
        // Get all stats in one object
        getAll() {
            return {
                memorizationPercent: DataManager.get('memorizationPercent', 0),
                completedFaces: DataManager.get('completedFaces', 0),
                totalTasmee3: DataManager.get('totalTasmee3', 0),
                extraTasmee3: DataManager.get('extraTasmee3', 0),
                completedAdhkar: DataManager.get('completedAdhkar', 0),
                notesCount: DataManager.get('notesCount', 0),
                favoritesCount: DataManager.get('favoritesCount', 0),
                streakDays: DataManager.get('streakDays', 0),
                totalAchievements: DataManager.get('totalAchievements', 0),
                totalBadges: DataManager.get('totalBadges', 0),
                lastActivity: DataManager.get('lastActivity', null),
                lastReadPosition: DataManager.get('lastReadPosition', null),
                dailyTasks: DataManager.get('dailyTasks', { completed: 0, total: 3 })
            };
        },

        // Update memorization percent based on completed faces
        updateMemorization() {
            const completedFaces = DataManager.get('completedFaces', 0);
            const percent = Math.round((completedFaces / TOTAL_FACES) * 100);
            DataManager.set('memorizationPercent', percent);
            return percent;
        },

        // Update notes count
        updateNotesCount() {
            const notes = DataManager.get('notes', []);
            DataManager.set('notesCount', notes.length);
            return notes.length;
        },

        // Update favorites count
        updateFavoritesCount() {
            const favorites = DataManager.get('favorites', []);
            DataManager.set('favoritesCount', favorites.length);
            return favorites.length;
        },

        // Update achievements count
        updateAchievements() {
            const achievements = DataManager.get('achievements', []);
            DataManager.set('totalAchievements', achievements.length);
            return achievements.length;
        },

        // Update badges count
        updateBadges() {
            const badges = DataManager.get('badges', []);
            DataManager.set('totalBadges', badges.length);
            return badges.length;
        },

        // Record activity
        recordActivity(type, details = {}) {
            const activity = {
                type: type,
                details: details,
                date: new Date().toISOString()
            };
            DataManager.set('lastActivity', activity);
            return activity;
        },

        // Update streak: count unique days with tasmee3 activity
        // Each unique day with tasmee3 counts as ONE streak day
        updateStreak() {
            const history = DataManager.get('tasmee3History', []);
            const uniqueDays = new Set();

            history.forEach(entry => {
                if (entry.date) {
                    const day = new Date(entry.date).toDateString();
                    uniqueDays.add(day);
                }
            });

            const streak = uniqueDays.size;
            DataManager.set('streakDays', streak);
            return streak;
        }
    };

    // ==================== TASMee3 MANAGER ====================
    const Tasmee3Manager = {
        // Get face data
        getFaceData(faceNum) {
            const allData = DataManager.get('faceData', {});
            return allData[faceNum] || { count: 0, completed: false, lastDate: null };
        },

        // Set face data
        setFaceData(faceNum, data) {
            const allData = DataManager.get('faceData', {});
            allData[faceNum] = data;
            DataManager.set('faceData', allData);
        },

        // Add tasmee3 to a face
        add(faceNum, type = 'new') {
            faceNum = parseInt(faceNum);
            const faceData = this.getFaceData(faceNum);

            faceData.count = (faceData.count || 0) + 1;
            faceData.lastDate = new Date().toISOString();

            // Check completion
            let completed = false;
            if (faceData.count >= TARGET_PER_FACE && !faceData.completed) {
                faceData.completed = true;
                completed = true;

                // Update completed faces count
                const completedFaces = DataManager.get('completedFaces', 0) + 1;
                DataManager.set('completedFaces', completedFaces);
                StatsEngine.updateMemorization();
            }

            this.setFaceData(faceNum, faceData);

            // Update total tasmee3
            const total = DataManager.get('totalTasmee3', 0) + 1;
            DataManager.set('totalTasmee3', total);

            // Add to history
            const history = DataManager.get('tasmee3History', []);
            history.push({
                face: faceNum,
                type: type,
                date: new Date().toISOString()
            });
            DataManager.set('tasmee3History', history);

            // Update streak (unique days with tasmee3)
            StatsEngine.updateStreak();

            // Record activity
            StatsEngine.recordActivity('tasmee3', { face: faceNum, type: type, completed: completed });

            return {
                faceData: faceData,
                completed: completed,
                total: total
            };
        },

        // Add extra tasmee3 (beyond target)
        addExtra(faceNum) {
            faceNum = parseInt(faceNum);
            const result = this.add(faceNum, 'extra');

            const extra = DataManager.get('extraTasmee3', 0) + 1;
            DataManager.set('extraTasmee3', extra);

            return result;
        },

        // Remove tasmee3 from a face
        remove(faceNum) {
            faceNum = parseInt(faceNum);
            const faceData = this.getFaceData(faceNum);

            if (faceData.count <= 0) {
                return { success: false, message: 'لا يوجد تسميعات لحذفها' };
            }

            const wasCompleted = faceData.completed;
            faceData.count = Math.max(0, faceData.count - 1);

            if (wasCompleted && faceData.count < TARGET_PER_FACE) {
                faceData.completed = false;
                const completedFaces = Math.max(0, DataManager.get('completedFaces', 0) - 1);
                DataManager.set('completedFaces', completedFaces);
                StatsEngine.updateMemorization();
            }

            this.setFaceData(faceNum, faceData);

            const total = Math.max(0, DataManager.get('totalTasmee3', 0) - 1);
            DataManager.set('totalTasmee3', total);

            // Update history - remove last entry for this face
            const history = DataManager.get('tasmee3History', []);
            const lastIndex = history.map(h => h.face).lastIndexOf(faceNum);
            if (lastIndex >= 0) {
                history.splice(lastIndex, 1);
                DataManager.set('tasmee3History', history);
            }

            // Recalculate streak
            StatsEngine.updateStreak();

            StatsEngine.recordActivity('tasmee3_remove', { face: faceNum });

            return { success: true, faceData: faceData, total: total };
        },

        // Get all faces summary
        getAllFaces() {
            const allData = DataManager.get('faceData', {});
            const result = [];
            for (let i = 1; i <= TOTAL_FACES; i++) {
                result.push({
                    face: i,
                    ...this.getFaceData(i)
                });
            }
            return result;
        },

        // Get history
        getHistory(limit = 50) {
            const history = DataManager.get('tasmee3History', []);
            return history.slice(-limit).reverse();
        },

        // Reset all tasmee3 data
        reset() {
            const faceData = {};
            for (let i = 1; i <= TOTAL_FACES; i++) {
                faceData[i] = { count: 0, completed: false, lastDate: null };
            }
            DataManager.set('faceData', faceData);
            DataManager.set('totalTasmee3', 0);
            DataManager.set('extraTasmee3', 0);
            DataManager.set('completedFaces', 0);
            DataManager.set('memorizationPercent', 0);
            DataManager.set('tasmee3History', []);
            DataManager.set('streakDays', 0);
            DataManager.set('lastActivity', null);
            return true;
        }
    };

    // ==================== ADHKAR MANAGER ====================
    const AdhkarManager = {
        // Get adhkar data
        getAll() {
            return DataManager.get('adhkarData', {
                morning: { completed: false, date: null },
                evening: { completed: false, date: null },
                sleep: { completed: false, date: null },
                prayer: { completed: false, date: null },
                ruqya: { completed: false, date: null },
                istighfar: { completed: false, date: null },
                travel: { completed: false, date: null },
                food: { completed: false, date: null }
            });
        },

        // Mark adhkar as completed
        complete(type) {
            const data = this.getAll();
            if (!data[type]) data[type] = {};

            const wasCompleted = data[type].completed;
            data[type].completed = true;
            data[type].date = new Date().toISOString();
            DataManager.set('adhkarData', data);

            // Update completed count if first time today
            if (!wasCompleted) {
                const today = new Date().toDateString();
                const lastCountDate = DataManager.get('lastAdhkarCountDate', '');
                let count = DataManager.get('completedAdhkar', 0);

                if (lastCountDate !== today) {
                    DataManager.set('lastAdhkarCountDate', today);
                    count = 0;
                }
                count++;
                DataManager.set('completedAdhkar', count);
            }

            StatsEngine.recordActivity('adhkar', { type: type });

            return data[type];
        },

        // Reset daily adhkar
        resetDaily() {
            const data = this.getAll();
            Object.keys(data).forEach(key => {
                data[key].completed = false;
            });
            DataManager.set('adhkarData', data);
            DataManager.set('completedAdhkar', 0);
        },

        // Get today's progress
        getTodayProgress() {
            const data = this.getAll();
            const total = Object.keys(data).length;
            const completed = Object.values(data).filter(d => d.completed).length;
            return { completed, total, percent: Math.round((completed / total) * 100) };
        }
    };

    // ==================== FAVORITES MANAGER ====================
    const FavoritesManager = {
        getAll() {
            return DataManager.get('favorites', []);
        },

        add(ayah, page, surah) {
            const favorites = this.getAll();
            const exists = favorites.find(f => f.ayah === ayah && f.page === page && f.surah === surah);
            if (exists) return { success: false, message: 'الآية محفوظة مسبقاً' };

            favorites.push({
                ayah: ayah,
                page: page,
                surah: surah,
                date: new Date().toISOString()
            });
            DataManager.set('favorites', favorites);
            StatsEngine.updateFavoritesCount();
            StatsEngine.recordActivity('favorite', { ayah, page, surah });
            return { success: true };
        },

        remove(index) {
            const favorites = this.getAll();
            if (index >= 0 && index < favorites.length) {
                favorites.splice(index, 1);
                DataManager.set('favorites', favorites);
                StatsEngine.updateFavoritesCount();
                return { success: true };
            }
            return { success: false };
        },

        isFavorite(ayah, page) {
            const favorites = this.getAll();
            return favorites.some(f => f.ayah === ayah && f.page === page);
        }
    };

    // ==================== NOTES MANAGER ====================
    const NotesManager = {
        getAll() {
            return DataManager.get('notes', []);
        },

        add(text, page, surah) {
            const notes = this.getAll();
            notes.push({
                text: text,
                page: page,
                surah: surah,
                date: new Date().toISOString()
            });
            DataManager.set('notes', notes);
            StatsEngine.updateNotesCount();
            StatsEngine.recordActivity('note', { page, surah });
            return { success: true };
        },

        remove(index) {
            const notes = this.getAll();
            if (index >= 0 && index < notes.length) {
                notes.splice(index, 1);
                DataManager.set('notes', notes);
                StatsEngine.updateNotesCount();
                return { success: true };
            }
            return { success: false };
        },

        getByPage(page) {
            return this.getAll().filter(n => n.page === page);
        }
    };

    // ==================== ACHIEVEMENTS MANAGER ====================
    const AchievementsManager = {
        getAll() {
            return DataManager.get('achievements', []);
        },

        getBadges() {
            return DataManager.get('badges', []);
        },

        checkAndAward() {
            const achievements = this.getAll();
            const badges = this.getBadges();
            const stats = StatsEngine.getAll();
            const newAchievements = [];
            const newBadges = [];

            // Check achievements
            const checks = [
                { id: 'first_tasmee3', name: 'أول تسميع', condition: stats.totalTasmee3 >= 1, icon: '🎤' },
                { id: 'ten_tasmee3', name: '10 تسميعات', condition: stats.totalTasmee3 >= 10, icon: '🎤' },
                { id: 'hundred_tasmee3', name: '100 تسميعة', condition: stats.totalTasmee3 >= 100, icon: '🎤' },
                { id: 'first_face', name: 'أول وجه مكتمل', condition: stats.completedFaces >= 1, icon: '📖' },
                { id: 'half_baqarah', name: 'نصف البقرة', condition: stats.completedFaces >= 24, icon: '📖' },
                { id: 'full_baqarah', name: 'البقرة كاملة', condition: stats.completedFaces >= 48, icon: '🏆' },
                { id: 'first_note', name: 'أول ملاحظة', condition: stats.notesCount >= 1, icon: '📝' },
                { id: 'first_favorite', name: 'أول مفضلة', condition: stats.favoritesCount >= 1, icon: '⭐' },
                { id: 'week_streak', name: 'أسبوع مداومة', condition: stats.streakDays >= 7, icon: '🔥' },
                { id: 'month_streak', name: 'شهر مداومة', condition: stats.streakDays >= 30, icon: '🔥' }
            ];

            checks.forEach(check => {
                if (check.condition && !achievements.find(a => a.id === check.id)) {
                    const achievement = {
                        id: check.id,
                        name: check.name,
                        icon: check.icon,
                        date: new Date().toISOString()
                    };
                    achievements.push(achievement);
                    newAchievements.push(achievement);
                }
            });

            if (newAchievements.length > 0) {
                DataManager.set('achievements', achievements);
                StatsEngine.updateAchievements();
            }

            // Check badges (higher tier)
            const badgeChecks = [
                { id: 'beginner', name: 'مبتدئ', condition: stats.completedFaces >= 1, icon: '🥉' },
                { id: 'intermediate', name: 'متوسط', condition: stats.completedFaces >= 12, icon: '🥈' },
                { id: 'advanced', name: 'متقدم', condition: stats.completedFaces >= 24, icon: '🥇' },
                { id: 'expert', name: 'خبير', condition: stats.completedFaces >= 48, icon: '👑' }
            ];

            badgeChecks.forEach(check => {
                if (check.condition && !badges.find(b => b.id === check.id)) {
                    const badge = {
                        id: check.id,
                        name: check.name,
                        icon: check.icon,
                        date: new Date().toISOString()
                    };
                    badges.push(badge);
                    newBadges.push(badge);
                }
            });

            if (newBadges.length > 0) {
                DataManager.set('badges', badges);
                StatsEngine.updateBadges();
            }

            return { newAchievements, newBadges };
        }
    };

    // ==================== SYNC MANAGER ====================
    const SyncManager = {
        listeners: {},

        // Subscribe to a key change
        subscribe(key, callback) {
            if (!this.listeners[key]) this.listeners[key] = [];
            this.listeners[key].push(callback);
        },

        // Unsubscribe
        unsubscribe(key, callback) {
            if (this.listeners[key]) {
                this.listeners[key] = this.listeners[key].filter(cb => cb !== callback);
            }
        },

        // Notify listeners (called by DataManager.set)
        notify(key, value) {
            if (this.listeners[key]) {
                this.listeners[key].forEach(cb => {
                    try { cb(value, key); } catch (e) { console.error('Sync callback error:', e); }
                });
            }
        },

        // Listen to storage events from other pages/tabs
        initStorageListener() {
            window.addEventListener('storage', (e) => {
                if (e.key && e.key.startsWith(STORAGE_PREFIX)) {
                    const key = e.key.replace(STORAGE_PREFIX, '');
                    let newValue = e.newValue;
                    try { newValue = JSON.parse(newValue); } catch {}
                    this.notify(key, newValue);
                }
            });
        }
    };

    // ==================== UI HELPERS ====================
    const UI = {
        // Show toast notification
        toast(message, icon = '✓', type = 'success', duration = 3000) {
            let toastEl = document.getElementById('artaqi-toast');
            if (!toastEl) {
                toastEl = document.createElement('div');
                toastEl.id = 'artaqi-toast';
                toastEl.style.cssText = `
                    position: fixed; bottom: 100px; left: 50%; transform: translateX(-50%) translateY(20px);
                    background: #0A3A30; border: 1px solid rgba(212,175,55,0.3); border-radius: 16px;
                    padding: 14px 24px; box-shadow: 0 15px 35px rgba(0,0,0,0.35); z-index: 9999;
                    display: flex; align-items: center; gap: 10px; font-size: 14px; color: #FFFFFF;
                    opacity: 0; visibility: hidden; transition: all 0.3s ease; font-family: 'Cairo', sans-serif;
                `;
                toastEl.innerHTML = '<span id="artaqi-toast-icon" style="font-size:18px;"></span><span id="artaqi-toast-msg"></span>';
                document.body.appendChild(toastEl);
            }

            document.getElementById('artaqi-toast-icon').textContent = icon;
            document.getElementById('artaqi-toast-msg').textContent = message;
            toastEl.style.borderColor = type === 'success' ? 'rgba(30,106,89,0.5)' : type === 'error' ? 'rgba(255,107,107,0.5)' : 'rgba(212,175,55,0.3)';
            toastEl.style.opacity = '1';
            toastEl.style.visibility = 'visible';
            toastEl.style.transform = 'translateX(-50%) translateY(0)';

            setTimeout(() => {
                toastEl.style.opacity = '0';
                toastEl.style.visibility = 'hidden';
                toastEl.style.transform = 'translateX(-50%) translateY(20px)';
            }, duration);
        },

        // Animate number counting
        animateNumber(element, target, duration = 1000) {
            const start = parseInt(element.textContent) || 0;
            const startTime = performance.now();

            function update(currentTime) {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const easeOut = 1 - Math.pow(1 - progress, 3);
                const current = Math.floor(start + (target - start) * easeOut);
                element.textContent = current;
                if (progress < 1) requestAnimationFrame(update);
            }
            requestAnimationFrame(update);
        },

        // Format Arabic number
        toArabicNum(num) {
            const arabic = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
            return num.toString().split('').map(d => arabic[parseInt(d)] || d).join('');
        },

        // Format date
        formatDate(dateStr) {
            const date = new Date(dateStr);
            return date.toLocaleDateString('ar-SA', { year: 'numeric', month: 'short', day: 'numeric' });
        },

        // Format time
        formatTime(dateStr) {
            const date = new Date(dateStr);
            return date.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
        }
    };

    // ==================== INITIALIZATION ====================
    function init() {
        // Initialize default data if first visit
        if (!DataManager.has('initialized')) {
            const defaults = {
                initialized: true,
                firstVisitDate: new Date().toISOString(),
                memorizationPercent: 0,
                completedFaces: 0,
                totalTasmee3: 0,
                extraTasmee3: 0,
                completedAdhkar: 0,
                notesCount: 0,
                favoritesCount: 0,
                streakDays: 0,
                totalAchievements: 0,
                totalBadges: 0,
                lastActivity: null,
                lastReadPosition: null,
                dailyTasks: { completed: 0, total: 3 },
                faceData: {},
                tasmee3History: [],
                adhkarData: {
                    morning: { completed: false, date: null },
                    evening: { completed: false, date: null },
                    sleep: { completed: false, date: null },
                    prayer: { completed: false, date: null },
                    ruqya: { completed: false, date: null },
                    istighfar: { completed: false, date: null },
                    travel: { completed: false, date: null },
                    food: { completed: false, date: null }
                },
                favorites: [],
                notes: [],
                achievements: [],
                badges: []
            };

            // Initialize face data
            for (let i = 1; i <= TOTAL_FACES; i++) {
                defaults.faceData[i] = { count: 0, completed: false, lastDate: null };
            }

            Object.keys(defaults).forEach(key => DataManager.set(key, defaults[key]));
        }

        // Recalculate streak on init (in case data was modified externally)
        StatsEngine.updateStreak();

        // Start listening to storage events from other pages
        SyncManager.initStorageListener();
    }

    // ==================== EXPORT GLOBAL API ====================
    window.Artaqi = {
        DataManager,
        StatsEngine,
        Tasmee3Manager,
        AdhkarManager,
        FavoritesManager,
        NotesManager,
        AchievementsManager,
        SyncManager,
        UI,
        Constants: { TOTAL_FACES, TARGET_PER_FACE, TOTAL_AYAHS, STORAGE_PREFIX },
        init
    };

    // Auto-init on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();