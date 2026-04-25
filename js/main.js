(function() {
    'use strict';

    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
        document.documentElement.classList.add('touch-device');
        
        let lastTouchEnd = 0;
        document.addEventListener('touchend', function(event) {
            const now = Date.now();
            if (now - lastTouchEnd <= 300) {
                event.preventDefault();
            }
            lastTouchEnd = now;
        }, false);

        document.body.style.setProperty('-webkit-touch-callout', 'none');
        document.body.style.setProperty('-webkit-user-select', 'none');
    }

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    });
})();

class NavigationManager {
    constructor() {
        this.currentPage = 'home';
        this.navbar = document.getElementById('navbar');
        this.navToggle = document.getElementById('navToggle');
        this.navMenu = document.getElementById('navMenu');
        this.bottomNav = document.getElementById('bottomNav');
        this.pages = document.querySelectorAll('.page');
        this.navLinks = document.querySelectorAll('.nav-link');
        this.bottomNavItems = document.querySelectorAll('.bottom-nav-item');

        this.init();
    }

    init() {
        this.bindEvents();
        this.handleScroll();
        this.initFromHash();

        window.addEventListener('scroll', () => this.handleScroll());
        window.addEventListener('hashchange', () => this.handleHashChange());
    }

    bindEvents() {
        if (this.navToggle) {
            this.navToggle.addEventListener('click', () => this.toggleMobileMenu());
        }

        this.navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                this.navigateTo(page);
                this.closeMobileMenu();
            });
        });

        this.bottomNavItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const page = item.dataset.page;
                this.navigateTo(page);
            });
        });

        document.querySelectorAll('[data-page="home"] .nav-brand').forEach(brand => {
            brand.addEventListener('click', (e) => {
                e.preventDefault();
                this.navigateTo('home');
            });
        });

        document.addEventListener('click', (e) => {
            if (this.navMenu && this.navMenu.classList.contains('open')) {
                if (!this.navMenu.contains(e.target) && !this.navToggle.contains(e.target)) {
                    this.closeMobileMenu();
                }
            }
        });
    }

    navigateTo(pageName) {
        if (!pageName || pageName === this.currentPage) return;

        this.currentPage = pageName;

        this.pages.forEach(page => {
            page.classList.remove('active');
        });

        const targetPage = document.getElementById(`page-${pageName}`);
        if (targetPage) {
            targetPage.classList.add('active');
        }

        this.updateNavigationState(pageName);

        window.location.hash = pageName;

        if (pageName === 'profile') {
            setTimeout(() => profileManager?.updateDashboard(), 100);
        } else if (pageName === 'home') {
            bookManager?.render();
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    updateNavigationState(activePage) {
        this.navLinks.forEach(link => {
            link.classList.toggle('active', link.dataset.page === activePage);
        });

        this.bottomNavItems.forEach(item => {
            item.classList.toggle('active', item.dataset.page === activePage);
        });
    }

    toggleMobileMenu() {
        if (this.navToggle && this.navMenu) {
            this.navToggle.classList.toggle('open');
            this.navMenu.classList.toggle('open');
        }
    }

    closeMobileMenu() {
        if (this.navToggle) this.navToggle.classList.remove('open');
        if (this.navMenu) this.navMenu.classList.remove('open');
    }

    handleScroll() {
        if (this.navbar) {
            if (window.scrollY > 20) {
                this.navbar.classList.add('scrolled');
            } else {
                this.navbar.classList.remove('scrolled');
            }
        }
    }

    handleHashChange() {
        this.initFromHash();
    }

    initFromHash() {
        const hash = window.location.hash.slice(1) || 'home';
        this.navigateTo(hash);
    }
}

let navigationManager;

class ToastManager {
    static show(message, type = 'info', duration = 3000) {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span class="toast-message">${message}</span>
            <button class="toast-close" onclick="this.parentElement.remove()">×</button>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideOutRight 0.3s ease forwards';
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }
}

class ConfirmDialog {
    static show(options = {}) {
        return new Promise((resolve) => {
            const dialog = document.getElementById('confirmDialog');
            if (!dialog) {
                resolve(true);
                return;
            }

            const iconEl = document.getElementById('confirmIcon');
            const titleEl = document.getElementById('confirmTitle');
            const messageEl = document.getElementById('confirmMessage');
            const okBtn = document.getElementById('confirmOk');
            const cancelBtn = document.getElementById('confirmCancel');

            iconEl.textContent = options.icon || '⚠️';
            titleEl.textContent = options.title || '确认操作';
            messageEl.textContent = options.message || '确定要执行此操作吗？';

            dialog.classList.add('active');

            const cleanup = () => {
                dialog.classList.remove('active');
                okBtn.removeEventListener('click', onOk);
                cancelBtn.removeEventListener('click', onCancel);
            };

            const onOk = () => { cleanup(); resolve(true); };
            const onCancel = () => { cleanup(); resolve(false); };

            okBtn.addEventListener('click', onOk);
            cancelBtn.addEventListener('click', onCancel);

            dialog.querySelector('.modal-overlay').addEventListener('click', onCancel, { once: true });
        });
    }
}

class BookManager {
    constructor() {
        this.books = this.loadBooks();
        this.currentEditId = null;
        this.currentSort = 'newest';
        this.currentView = 'grid';

        this.initElements();
        this.bindEvents();
        this.render();
    }

    initElements() {
        this.addBookBtn = document.getElementById('addBookBtn');
        this.randomBookBtn = document.getElementById('randomBookBtn');
        this.modal = document.getElementById('bookModal');
        this.closeModal = document.getElementById('closeModal');
        this.cancelBtn = document.getElementById('cancelBtn');
        this.bookForm = document.getElementById('bookForm');
        this.modalTitle = document.getElementById('modalTitle');
        this.booksList = document.getElementById('booksList');
        this.emptyState = document.getElementById('emptyState');
        this.noResults = document.getElementById('noResults');
        this.searchInput = document.getElementById('searchInput');
        this.clearSearchBtn = document.getElementById('clearSearch');
        this.filterCategory = document.getElementById('filterCategory');
        this.filterStatus = document.getElementById('filterStatus');
        this.booksCount = document.getElementById('booksCount');
        this.progressRange = document.getElementById('progressRange');
        this.progressNumber = document.getElementById('progress');
        this.progressTrackContainer = document.querySelector('.progress-track-container');
        this.progressBubble = document.getElementById('progressBubble');
        this.progressFill = document.querySelector('.progress-track-fill');
        this.bookImageInput = document.getElementById('bookImage');
        this.bookImageData = document.getElementById('bookImageData');
        this.imageUploadArea = document.getElementById('imageUploadArea');
        this.imagePlaceholder = document.getElementById('imagePlaceholder');
        this.imagePreviewWrapper = document.getElementById('imagePreviewWrapper');
        this.imagePreview = document.getElementById('imagePreview');
        this.imageRemoveBtn = document.getElementById('imageRemoveBtn');

        this.totalBooksEl = document.getElementById('totalBooks');
        this.completedBooksEl = document.getElementById('completedBooks');
        this.readingBooksEl = document.getElementById('readingBooks');
        this.avgProgressEl = document.getElementById('avgProgress');
    }

    bindEvents() {
        if (this.addBookBtn) {
            this.addBookBtn.addEventListener('click', () => this.openAddModal());
        }

        if (this.randomBookBtn) {
            this.randomBookBtn.addEventListener('click', () => this.randomRecommendation());
        }

        if (this.closeModal) {
            this.closeModal.addEventListener('click', () => this.closeModalFn());
        }

        if (this.cancelBtn) {
            this.cancelBtn.addEventListener('click', () => this.closeModalFn());
        }

        if (this.bookForm) {
            this.bookForm.addEventListener('submit', (e) => this.handleSubmit(e));
        }

        if (this.searchInput) {
            this.searchInput.addEventListener('input', () => {
                this.render();
                this.toggleClearButton();
            });
        }

        if (this.clearSearchBtn) {
            this.clearSearchBtn.addEventListener('click', () => {
                this.searchInput.value = '';
                this.render();
                this.toggleClearButton();
            });
        }

        if (this.filterCategory) {
            this.filterCategory.addEventListener('change', () => this.render());
        }

        if (this.filterStatus) {
            this.filterStatus.addEventListener('change', () => this.render());
        }

        if (this.progressRange && this.progressNumber) {
            this.progressRange.addEventListener('input', (e) => {
                const val = parseInt(e.target.value);
                this.progressNumber.value = val;
                this.updateProgressUI(val);
            });

            this.initProgressSlider();
        }

        document.querySelectorAll('.quick-preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const val = parseInt(btn.dataset.value);
                this.progressRange.value = val;
                this.progressNumber.value = val;
                this.updateProgressUI(val);

                document.querySelectorAll('.quick-preset-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        this.initImageUpload();

        document.querySelectorAll('.sort-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentSort = btn.dataset.sort;
                this.render();
            });
        });

        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentView = btn.dataset.view;
                this.render();
            });
        });

        if (this.modal) {
            this.modal.addEventListener('click', (e) => {
                if (e.target === this.modal || e.target.classList.contains('modal-overlay')) {
                    this.closeModalFn();
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modal?.classList.contains('active')) {
                this.closeModalFn();
            }
        });
    }

    loadBooks() {
        try {
            const saved = localStorage.getItem('myBookshelf');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            console.error('Failed to load books:', e);
            return [];
        }
    }

    saveBooks() {
        try {
            localStorage.setItem('myBookshelf', JSON.stringify(this.books));
        } catch (e) {
            console.error('Failed to save books:', e);
            ToastManager.show('保存失败，存储空间可能已满', 'error');
        }
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    openAddModal() {
        this.currentEditId = null;
        if (this.modalTitle) this.modalTitle.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 5v14M5 12h14"/>
            </svg>
            添加新书
        `;
        this.bookForm.reset();
        const bookIdInput = document.getElementById('bookId');
        if (bookIdInput) bookIdInput.value = '';
        if (this.progressRange) this.progressRange.value = 0;
        if (this.progressNumber) this.progressNumber.value = 0;
        this.updateProgressUI(0);
        this.resetImageUpload();
        this.modal.classList.add('active');
        setTimeout(() => {
            const nameInput = document.getElementById('bookName');
            if (nameInput) nameInput.focus();
        }, 300);
    }

    openEditModal(bookId) {
        const book = this.books.find(b => b.id === bookId);
        if (!book) return;

        this.currentEditId = bookId;

        if (this.modalTitle) this.modalTitle.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
            编辑书籍
        `;

        const fields = {
            'bookId': book.id,
            'bookName': book.name,
            'author': book.author,
            'category': book.category,
            'progress': book.progress,
            'notes': book.notes || ''
        };

        Object.entries(fields).forEach(([id, value]) => {
            const el = document.getElementById(id);
            if (el) el.value = value;
        });

        if (this.progressRange) this.progressRange.value = book.progress;
        if (this.progressNumber) this.progressNumber.value = book.progress;
        this.updateProgressUI(book.progress);

        if (book.imageData) {
            this.showImagePreview(book.imageData);
        } else {
            this.resetImageUpload();
        }

        this.modal.classList.add('active');
    }

    closeModalFn() {
        if (this.modal) this.modal.classList.remove('active');
        if (this.bookForm) this.bookForm.reset();
        this.currentEditId = null;
    }

    async handleSubmit(e) {
        e.preventDefault();

        const nameInput = document.getElementById('bookName');
        const authorInput = document.getElementById('author');

        const bookData = {
            id: document.getElementById('bookId')?.value || this.generateId(),
            name: nameInput?.value.trim() || '',
            author: authorInput?.value.trim() || '',
            category: document.getElementById('category')?.value || '其他',
            progress: parseInt(document.getElementById('progress')?.value) || 0,
            notes: document.getElementById('notes')?.value.trim() || '',
            imageData: this.bookImageData?.value || '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (!bookData.name || !bookData.author) {
            ToastManager.show('请填写书名和作者！', 'warning');
            nameInput?.focus();
            return;
        }

        if (this.currentEditId) {
            const index = this.books.findIndex(b => b.id === this.currentEditId);
            if (index !== -1) {
                bookData.createdAt = this.books[index].createdAt;
                this.books[index] = bookData;
            }
            ToastManager.show('书籍已更新！✏️', 'success');
        } else {
            this.books.unshift(bookData);
            ToastManager.show('书籍已添加！📚', 'success');
            
            profileManager?.addActivity(`添加了《${bookData.name}》`, 'add');
        }

        this.saveBooks();
        this.closeModalFn();
        this.render();
    }

    async deleteBook(bookId) {
        const confirmed = await ConfirmDialog.show({
            icon: '🗑️',
            title: '删除书籍',
            message: '确定要删除这本书吗？此操作无法撤销。'
        });

        if (!confirmed) return;

        const book = this.books.find(b => b.id === bookId);
        this.books = this.books.filter(b => b.id !== bookId);
        this.saveBooks();
        this.render();
        ToastManager.show('书籍已删除！', 'success');

        if (book) {
            profileManager?.addActivity(`删除了《${book.name}》`, 'delete');
        }
    }

    updateProgress(bookId, newProgress) {
        const book = this.books.find(b => b.id === bookId);
        if (book) {
            const oldProgress = book.progress;
            book.progress = Math.min(100, Math.max(0, parseInt(newProgress)));
            book.updatedAt = new Date().toISOString();
            this.saveBooks();
            this.render();

            if (oldProgress !== 100 && book.progress === 100) {
                ToastManager.show('🎉 恭喜你读完了一本书！', 'success');
                profileManager?.addActivity(`完成了《${book.name}》的阅读 🎉`, 'complete');
            } else if (newProgress > 0 && oldProgress === 0) {
                profileManager?.addActivity(`开始阅读《${book.name}》`, 'start');
            }
        }
    }

    async quickUpdateProgress(bookId) {
        const book = this.books.find(b => b.id === bookId);
        if (!book) return;

        const newProgress = prompt(
            `当前进度：${book.progress}%\n\n请输入新的阅读进度（0-100）：`,
            book.progress
        );
        
        if (newProgress !== null && !isNaN(newProgress)) {
            const progress = parseInt(newProgress);
            if (progress >= 0 && progress <= 100) {
                this.updateProgress(bookId, progress);
                ToastManager.show(`进度已更新为 ${progress}%`, 'info');
            } else {
                ToastManager.show('请输入 0-100 之间的数字！', 'warning');
            }
        }
    }

    randomRecommendation() {
        if (this.books.length === 0) {
            ToastManager.show('还没有添加任何书籍哦~', 'warning');
            return;
        }

        const readingBooks = this.books.filter(b => b.progress > 0 && b.progress < 100);
        const notStartedBooks = this.books.filter(b => b.progress === 0);
        let pool = [];

        if (readingBooks.length > 0) {
            pool = readingBooks;
        } else if (notStartedBooks.length > 0) {
            pool = notStartedBooks;
        } else {
            pool = this.books;
        }

        const randomBook = pool[Math.floor(Math.random() * pool.length)];
        
        ToastManager.show(`推荐：《${randomBook.name}》by ${randomBook.author}`, 'info', 4000);
        
        const card = document.querySelector(`[data-book-id="${randomBook.id}"]`);
        if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.style.boxShadow = '0 0 0 3px var(--primary-color)';
            setTimeout(() => {
                card.style.boxShadow = '';
            }, 2000);
        }
    }

    getFilteredAndSortedBooks() {
        let filtered = [...this.books];
        
        const searchTerm = this.searchInput?.value.toLowerCase().trim() || '';
        if (searchTerm) {
            filtered = filtered.filter(book => 
                book.name.toLowerCase().includes(searchTerm) ||
                book.author.toLowerCase().includes(searchTerm)
            );
        }

        const categoryFilter = this.filterCategory?.value || 'all';
        if (categoryFilter !== 'all') {
            filtered = filtered.filter(book => book.category === categoryFilter);
        }

        const statusFilter = this.filterStatus?.value || 'all';
        if (statusFilter !== 'all') {
            filtered = filtered.filter(book => {
                if (statusFilter === 'completed') return book.progress === 100;
                if (statusFilter === 'reading') return book.progress > 0 && book.progress < 100;
                if (statusFilter === 'not-started') return book.progress === 0;
                return true;
            });
        }

        switch (this.currentSort) {
            case 'oldest':
                filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
                break;
            case 'name':
                filtered.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
                break;
            case 'progress-desc':
                filtered.sort((a, b) => b.progress - a.progress);
                break;
            case 'progress-asc':
                filtered.sort((a, b) => a.progress - b.progress);
                break;
            case 'newest':
            default:
                filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                break;
        }

        return filtered;
    }

    getStatus(progress) {
        if (progress === 100) return { text: '已完成', class: 'status-completed' };
        if (progress > 0) return { text: '在读中', class: 'status-reading' };
        return { text: '未开始', class: 'status-not-started' };
    }

    updateStats() {
        const total = this.books.length;
        const completed = this.books.filter(b => b.progress === 100).length;
        const reading = this.books.filter(b => b.progress > 0 && b.progress < 100).length;
        const avgProgress = total > 0 
            ? Math.round(this.books.reduce((sum, b) => sum + b.progress, 0) / total)
            : 0;

        this.animateNumber(this.totalBooksEl, total);
        this.animateNumber(this.completedBooksEl, completed);
        this.animateNumber(this.readingBooksEl, reading);
        if (this.avgProgressEl) this.avgProgressEl.textContent = avgProgress + '%';
    }

    animateNumber(element, target) {
        if (!element) return;
        const current = parseInt(element.textContent) || 0;
        if (current === target) return;

        const increment = target > current ? 1 : -1;
        const duration = 400;
        const steps = Math.abs(target - current);
        const stepDuration = duration / steps;

        let value = current;
        const timer = setInterval(() => {
            value += increment;
            element.textContent = value;
            if (value === target) clearInterval(timer);
        }, stepDuration);
    }

    initProgressSlider() {
        if (!this.progressTrackContainer || !this.progressRange) return;

        let isDragging = false;

        const updateFromPosition = (clientX) => {
            const rect = this.progressTrackContainer.getBoundingClientRect();
            const padding = 20;
            let percent = (clientX - rect.left - padding) / (rect.width - padding * 2);
            percent = Math.max(0, Math.min(1, percent));
            const val = Math.round(percent * 100);
            
            this.progressRange.value = val;
            this.progressNumber.value = val;
            this.updateProgressUI(val);
        };

        this.progressTrackContainer.addEventListener('mousedown', (e) => {
            isDragging = true;
            this.progressTrackContainer.classList.add('active');
            updateFromPosition(e.clientX);
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            updateFromPosition(e.clientX);
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                this.progressTrackContainer.classList.remove('active');
                this.updateQuickBtnState();
            }
        });

        this.progressTrackContainer.addEventListener('touchstart', (e) => {
            isDragging = true;
            this.progressTrackContainer.classList.add('active');
            updateFromPosition(e.touches[0].clientX);
        }, { passive: true });

        this.progressTrackContainer.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            e.preventDefault();
            updateFromPosition(e.touches[0].clientX);
        }, { passive: false });

        this.progressTrackContainer.addEventListener('touchend', () => {
            if (isDragging) {
                isDragging = false;
                this.progressTrackContainer.classList.remove('active');
                this.updateQuickBtnState();
            }
        });
    }

    updateProgressUI(val) {
        if (this.progressFill) {
            this.progressFill.style.width = val + '%';
        }

        if (this.progressBubble && this.progressTrackContainer) {
            this.progressBubble.textContent = val + '%';
            const containerWidth = this.progressTrackContainer.offsetWidth - 40;
            const bubbleLeft = 20 + (val / 100) * containerWidth;
            this.progressBubble.style.left = bubbleLeft + 'px';
        }

        this.updateQuickBtnState();
    }

    initImageUpload() {
        if (!this.imageUploadArea || !this.bookImageInput) return;

        this.imageUploadArea.addEventListener('click', () => {
            this.bookImageInput.click();
        });

        this.bookImageInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this.handleImageFile(file);
        });

        this.imageUploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.imageUploadArea.classList.add('dragover');
        });

        this.imageUploadArea.addEventListener('dragleave', () => {
            this.imageUploadArea.classList.remove('dragover');
        });

        this.imageUploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.imageUploadArea.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                this.handleImageFile(file);
            }
        });

        if (this.imageRemoveBtn) {
            this.imageRemoveBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.resetImageUpload();
            });
        }
    }

    handleImageFile(file) {
        if (!file.type.startsWith('image/')) {
            ToastManager.show('请选择图片文件！', 'warning');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            ToastManager.show('图片大小不能超过5MB！', 'warning');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const compressed = this.compressImage(img, file.type);
                this.showImagePreview(compressed);
                if (this.bookImageData) this.bookImageData.value = compressed;
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    compressImage(img, type) {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        const maxSize = 595;
        if (width > maxSize || height > maxSize) {
            if (width > height) {
                height = Math.round((height * maxSize) / width);
                width = maxSize;
            } else {
                width = Math.round((width * maxSize) / height);
                height = maxSize;
            }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL(type || 'image/jpeg', quality);

        while (dataUrl.length > 200 * 1024 && quality > 0.3) {
            quality -= 0.1;
            dataUrl = canvas.toDataURL(type || 'image/jpeg', quality);
        }

        return dataUrl;
    }

    showImagePreview(dataUrl) {
        if (this.imagePlaceholder) this.imagePlaceholder.style.display = 'none';
        if (this.imagePreviewWrapper) this.imagePreviewWrapper.style.display = 'block';
        if (this.imagePreview) this.imagePreview.src = dataUrl;
    }

    resetImageUpload() {
        if (this.bookImageInput) this.bookImageInput.value = '';
        if (this.bookImageData) this.bookImageData.value = '';
        if (this.imagePlaceholder) this.imagePlaceholder.style.display = 'flex';
        if (this.imagePreviewWrapper) this.imagePreviewWrapper.style.display = 'none';
        if (this.imagePreview) this.imagePreview.src = '';
    }

    updateQuickBtnState() {
        const currentVal = parseInt(this.progressRange?.value) || 0;
        document.querySelectorAll('.quick-preset-btn').forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.dataset.value) === currentVal);
        });
    }

    toggleClearButton() {
        if (this.clearSearchBtn && this.searchInput) {
            this.clearSearchBtn.style.display = this.searchInput.value ? 'flex' : 'none';
        }
    }

    createBookCard(book) {
        const status = this.getStatus(book.progress);
        
        const card = document.createElement('div');
        card.className = 'book-card';
        card.dataset.bookId = book.id;

        const coverHtml = book.imageData
            ? `<div class="book-cover-container"><img src="${book.imageData}" alt="${this.escapeHtml(book.name)}" class="book-cover-img" loading="lazy"></div>`
            : `<div class="book-cover-container"><div class="book-cover-placeholder">📖</div></div>`;

        card.innerHTML = `
            ${coverHtml}
            <div class="book-body">
            <div class="book-header">
                <div>
                    <h3 class="book-title">${this.escapeHtml(book.name)}</h3>
                    <p class="book-author">作者：${this.escapeHtml(book.author)}</p>
                </div>
                <span class="book-category">${this.escapeHtml(book.category)}</span>
            </div>

            <div class="progress-section">
                <div class="progress-info">
                    <span>阅读进度</span>
                    <span>${book.progress}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${book.progress}%"></div>
                </div>
                <span class="status-badge ${status.class}">${status.text}</span>
            </div>

            ${book.notes ? `<div class="book-notes">${this.escapeHtml(book.notes)}</div>` : ''}

            <div class="book-actions">
                <button onclick="bookManager.quickUpdateProgress('${book.id}')" 
                        class="btn btn-small btn-primary">
                    更新进度
                </button>
                <button onclick="bookManager.openEditModal('${book.id}')" 
                        class="btn btn-small btn-secondary">
                    编辑
                </button>
                <button onclick="bookManager.deleteBook('${book.id}')" 
                        class="btn btn-small btn-danger">
                    删除
                </button>
            </div>
            </div>
        `;

        return card;
    }

    render() {
        const filteredBooks = this.getFilteredAndSortedBooks();
        
        if (this.booksList) this.booksList.innerHTML = '';
        
        if (filteredBooks.length === 0) {
            if (this.emptyState) this.emptyState.style.display = this.books.length === 0 ? 'block' : 'none';
            if (this.noResults) this.noResults.style.display = this.books.length > 0 ? 'block' : 'none';
            if (this.booksList) this.booksList.style.display = 'none';
        } else {
            if (this.emptyState) this.emptyState.style.display = 'none';
            if (this.noResults) this.noResults.style.display = 'none';
            if (this.booksList) {
                this.booksList.style.display = this.currentView === 'grid' ? 'grid' : 'flex';
                
                if (this.currentView === 'list') {
                    this.booksList.className = 'books-list-view';
                } else {
                    this.booksList.className = 'books-grid';
                }
                
                filteredBooks.forEach(book => {
                    this.booksList.appendChild(this.createBookCard(book));
                });
            }
        }

        if (this.booksCount) {
            this.booksCount.textContent = `显示 ${filteredBooks.length} 本书`;
        }

        this.updateStats();
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

let bookManager;

class ProfileManager {
    constructor() {
        this.profile = this.loadProfile();
        this.activities = this.loadActivities();
        this.achievements = this.loadAchievements();
        
        this.initElements();
        this.bindEvents();
        this.updateProfileUI();
    }

    initElements() {
        this.userNameEl = document.getElementById('userName');
        this.userBioEl = document.getElementById('userBio');
        this.joinDateEl = document.getElementById('joinDate');
        this.streakDaysEl = document.getElementById('streakDays');
        this.editProfileBtn = document.getElementById('editProfileBtn');
        this.profileModal = document.getElementById('profileModal');
        this.profileForm = document.getElementById('profileForm');
        this.inputUserName = document.getElementById('inputUserName');
        this.inputUserBio = document.getElementById('inputUserBio');
        this.exportBtn = document.getElementById('exportDataBtn');
        this.importBtn = document.getElementById('importDataBtn');
        this.clearBtn = document.getElementById('clearDataBtn');
        this.importFileInput = document.getElementById('importFileInput');
    }

    bindEvents() {
        if (this.editProfileBtn) {
            this.editProfileBtn.addEventListener('click', () => this.openEditModal());
        }

        if (this.profileForm) {
            this.profileForm.addEventListener('submit', (e) => this.handleProfileSubmit(e));
        }

        if (this.exportBtn) {
            this.exportBtn.addEventListener('click', () => this.exportData());
        }

        if (this.importBtn) {
            this.importBtn.addEventListener('click', () => this.importFileInput?.click());
        }

        if (this.importFileInput) {
            this.importFileInput.addEventListener('change', (e) => this.importData(e));
        }

        if (this.clearBtn) {
            this.clearBtn.addEventListener('click', () => this.clearAllData());
        }
    }

    loadProfile() {
        try {
            const saved = localStorage.getItem('myBookshelf_profile');
            return saved ? JSON.parse(saved) : {
                name: '阅读爱好者',
                bio: '热爱阅读，享受知识带来的快乐 ✨',
                joinDate: new Date().toISOString(),
                avatar: null
            };
        } catch (e) {
            return { name: '阅读爱好者', bio: '', joinDate: new Date().toISOString() };
        }
    }

    saveProfile() {
        localStorage.setItem('myBookshelf_profile', JSON.stringify(this.profile));
    }

    loadActivities() {
        try {
            const saved = localStorage.getItem('myBookshelf_activities');
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            return [];
        }
    }

    saveActivities() {
        localStorage.setItem('myBookshelf_activities', JSON.stringify(this.activities));
    }

    loadAchievements() {
        const defaultAchievements = [
            { id: 'first_book', name: '初入书海', desc: '添加第一本书', icon: '📚', condition: (books) => books.length >= 1 },
            { id: 'five_books', name: '小有收获', desc: '收藏5本书', icon: '📖', condition: (books) => books.length >= 5 },
            { id: 'ten_books', name: '博览群书', desc: '收藏10本书', icon: '📚', condition: (books) => books.length >= 10 },
            { id: 'first_complete', name: '首战告捷', desc: '读完第一本书', icon: '🎯', condition: (books) => books.some(b => b.progress === 100) },
            { id: 'three_complete', name: '渐入佳境', desc: '读完3本书', icon: '🏆', condition: (books) => books.filter(b => b.progress === 100).length >= 3 },
            { id: 'five_complete', name: '读书达人', desc: '读完5本书', icon: '⭐', condition: (books) => books.filter(b => b.progress === 100).length >= 5 },
            { id: 'all_categories', name: '涉猎广泛', desc: '拥有所有分类的书籍', icon: '🌟', condition: (books) => {
                const categories = ['文学小说', '科技编程', '历史传记', '商业管理', '心理学'];
                return categories.every(cat => books.some(b => b.category === cat));
            }},
            { id: 'notes_master', name: '笔记达人', desc: '为3本书添加笔记', icon: '📝', condition: (books) => books.filter(b => b.notes && b.notes.length > 10).length >= 3 }
        ];

        try {
            const saved = localStorage.getItem('myBookshelf_achievements');
            const unlocked = saved ? JSON.parse(saved) : [];
            return defaultAchievements.map(a => ({
                ...a,
                unlocked: unlocked.includes(a.id),
                unlockDate: null
            }));
        } catch (e) {
            return defaultAchievements;
        }
    }

    checkAndUnlockAchievements() {
        const books = bookManager?.books || [];
        let newUnlocks = [];

        this.achievements.forEach(achievement => {
            if (!achievement.unlocked && achievement.condition(books)) {
                achievement.unlocked = true;
                achievement.unlockDate = new Date().toISOString();
                newUnlocks.push(achievement);
            }
        });

        if (newUnlocks.length > 0) {
            const unlockedIds = this.achievements.filter(a => a.unlocked).map(a => a.id);
            localStorage.setItem('myBookshelf_achievements', JSON.stringify(unlockedIds));

            newUnlocks.forEach(a => {
                setTimeout(() => {
                    ToastManager.show(`🏆 解锁成就：${a.name}！`, 'success', 5000);
                }, 500 * (newUnlocks.indexOf(a) + 1));
            });
        }

        return newUnlocks;
    }

    addActivity(text, type = 'general') {
        this.activities.unshift({
            id: Date.now().toString(),
            text,
            type,
            timestamp: new Date().toISOString()
        });

        if (this.activities.length > 50) {
            this.activities = this.activities.slice(0, 50);
        }

        this.saveActivities();
        this.renderActivities();
    }

    openEditModal() {
        if (this.inputUserName) this.inputUserName.value = this.profile.name;
        if (this.inputUserBio) this.inputUserBio.value = this.profile.bio;
        if (this.profileModal) this.profileModal.classList.add('active');
    }

    closeModal() {
        if (this.profileModal) this.profileModal.classList.remove('active');
    }

    async handleProfileSubmit(e) {
        e.preventDefault();

        this.profile.name = this.inputUserName?.value?.trim() || '阅读爱好者';
        this.profile.bio = this.inputUserBio?.value?.trim() || '';

        this.saveProfile();
        this.updateProfileUI();
        this.closeModal();
        ToastManager.show('个人资料已更新！', 'success');
    }

    updateProfileUI() {
        if (this.userNameEl) this.userNameEl.textContent = this.profile.name;
        if (this.userBioEl) this.userBioEl.textContent = this.profile.bio;
        
        if (this.joinDateEl) {
            const date = new Date(this.profile.joinDate);
            this.joinDateEl.textContent = date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
        }

        if (this.streakDaysEl) {
            this.streakDaysEl.textContent = this.calculateStreak();
        }
    }

    calculateStreak() {
        if (this.activities.length === 0) return 0;
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        let streak = 0;
        let currentDate = today;
        
        for (let i = 0; i < 365; i++) {
            const hasActivity = this.activities.some(a => {
                const actDate = new Date(a.timestamp);
                actDate.setHours(0, 0, 0, 0);
                return actDate.getTime() === currentDate.getTime();
            });
            
            if (hasActivity) {
                streak++;
                currentDate.setDate(currentDate.getDate() - 1);
            } else if (i === 0) {
                break;
            } else {
                break;
            }
        }
        
        return streak;
    }

    updateDashboard() {
        this.checkAndUnlockAchievements();
        this.renderCharts();
        this.renderAchievements();
        this.renderActivities();
        this.updateProfileUI();
    }

    renderCharts() {
        this.renderCategoryChart();
        this.renderStatusChart();
        this.renderTrendChart();
    }

    renderCategoryChart() {
        const container = document.getElementById('categoryBars');
        if (!container) return;

        const books = bookManager?.books || [];
        const categoryCounts = {};
        
        books.forEach(book => {
            categoryCounts[book.category] = (categoryCounts[book.category] || 0) + 1;
        });

        const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4'];
        const maxCount = Math.max(...Object.values(categoryCounts), 1);

        container.innerHTML = Object.entries(categoryCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([category, count], index) => {
                const percentage = (count / maxCount) * 100;
                const color = colors[index % colors.length];
                return `
                    <div class="category-bar-item">
                        <span class="category-bar-label">${category}</span>
                        <div class="category-bar-track">
                            <div class="category-bar-fill" style="width: ${percentage}%; background: ${color};">
                                ${count}
                            </div>
                        </div>
                        <span class="category-bar-count">${count}</span>
                    </div>
                `;
            }).join('');

        if (Object.keys(categoryCounts).length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #94a3b8; padding: 40px;">暂无数据</p>';
        }
    }

    renderStatusChart() {
        const books = bookManager?.books || [];
        const total = books.length;
        const completed = books.filter(b => b.progress === 100).length;
        const reading = books.filter(b => b.progress > 0 && b.progress < 100).length;
        const notStarted = total - completed - reading;

        const circumference = 2 * Math.PI * 40;
        const completedPercent = total > 0 ? (completed / total) : 0;
        const readingPercent = total > 0 ? (reading / total) : 0;

        const completedArc = document.getElementById('completedArc');
        const readingArc = document.getElementById('readingArc');
        const centerText = document.getElementById('donutCenterText');
        const legend = document.getElementById('statusLegend');

        if (completedArc) {
            completedArc.setAttribute('stroke-dasharray', `${completedPercent * circumference} ${circumference}`);
        }

        if (readingArc) {
            const readingOffset = completedPercent * circumference;
            readingArc.setAttribute('stroke-dasharray', `${readingPercent * circumference} ${circumference}`);
            readingArc.setAttribute('stroke-dashoffset', -readingOffset);
        }

        if (centerText) {
            centerText.textContent = total > 0 ? `${Math.round(completedPercent * 100)}%` : '0%';
        }

        if (legend) {
            legend.innerHTML = `
                <div class="legend-item">
                    <div class="legend-dot" style="background: #10b981;"></div>
                    <span>已完成 (${completed})</span>
                </div>
                <div class="legend-item">
                    <div class="legend-dot" style="background: #6366f1;"></div>
                    <span>在读中 (${reading})</span>
                </div>
                <div class="legend-item">
                    <div class="legend-dot" style="background: #e2e8f0;"></div>
                    <span>未开始 (${notStarted})</span>
                </div>
            `;
        }
    }

    renderTrendChart() {
        const arcsContainer = document.getElementById('trendArcs');
        const totalTextEl = document.getElementById('trendTotalText');
        const legendContainer = document.getElementById('trendLegend');
        if (!arcsContainer) return;

        const books = bookManager?.books || [];
        const months = [];
        const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

        for (let i = 11; i >= 0; i--) {
            const date = new Date();
            date.setMonth(date.getMonth() - i);
            months.push({
                label: monthNames[date.getMonth()],
                year: date.getFullYear(),
                month: date.getMonth(),
                count: 0
            });
        }

        books.forEach(book => {
            const createdDate = new Date(book.createdAt);
            const monthData = months.find(m => m.month === createdDate.getMonth() && m.year === createdDate.getFullYear());
            if (monthData) monthData.count++;
        });

        const total = months.reduce((sum, m) => sum + m.count, 0);
        if (totalTextEl) {
            totalTextEl.textContent = total;
        }

        const colors = [
            '#6366f1', '#8b5cf6', '#a78bfa', '#c4b5fd',
            '#ec4899', '#f472b6', '#f9a8d4', '#fbcfe8',
            '#10b981', '#34d399', '#6ee7b7', '#a7f3d0'
        ];

        const radius = 40;
        const circumference = 2 * Math.PI * radius;

        let currentOffset = -circumference / 4;

        arcsContainer.innerHTML = months.map((month, index) => {
            if (month.count === 0) return '';
            
            const percentage = month.count / Math.max(total, 1);
            const dashLength = percentage * circumference;
            const color = colors[index % colors.length];

            const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            arc.setAttribute('cx', '50');
            arc.setAttribute('cy', '50');
            arc.setAttribute('r', String(radius));
            arc.setAttribute('fill', 'none');
            arc.setAttribute('stroke', color);
            arc.setAttribute('stroke-width', '10');
            arc.setAttribute('stroke-linecap', 'round');
            arc.setAttribute('stroke-dasharray', `${dashLength} ${circumference - dashLength}`);
            arc.setAttribute('stroke-dashoffset', String(currentOffset));
            arc.style.cursor = 'pointer';
            arc.style.transition = 'all 0.8s cubic-bezier(0.4, 0, 0.2, 1)';

            currentOffset -= dashLength;

            return `<circle cx="50" cy="50" r="${radius}" fill="none" stroke="${color}" 
                        stroke-width="10" stroke-linecap="round"
                        stroke-dasharray="${dashLength} ${circumference - dashLength}" 
                        stroke-dashoffset="${currentOffset + dashLength}"
                        style="cursor:pointer; transition: all 0.8s cubic-bezier(0.4, 0, 0.2, 1)"
                        onmouseover="this.style.stroke-width='14'; this.style.filter='brightness(1.1)'"
                        onmouseout="this.style.stroke-width='10'; this.style.filter=''"/>`;
        }).join('');

        if (legendContainer) {
            const activeMonths = months.filter(m => m.count > 0);
            
            if (activeMonths.length === 0) {
                legendContainer.innerHTML = '<p style="grid-column: 1/-1; text-align:center; color:#94a3b8; padding:20px;">本年暂无添加记录</p>';
            } else {
                legendContainer.innerHTML = months.map((month, index) => `
                    <div class="trend-legend-item" title="${month.label}: ${month.count}本书">
                        <span class="trend-legend-dot" style="background:${colors[index % colors.length]}; ${month.count===0?'opacity:0.25':''}"></span>
                        <span class="trend-legend-label" style="${month.count===0?'color:#cbd5e1':''}">${month.label}</span>
                        <span class="trend-legend-count">${month.count}</span>
                    </div>
                `).join('');
            }
        }

        if (total === 0) {
            arcsContainer.innerHTML = '';
        }
    }

    renderAchievements() {
        const grid = document.getElementById('achievementsGrid');
        if (!grid) return;

        grid.innerHTML = this.achievements.map(achievement => `
            <div class="achievement-card ${achievement.unlocked ? 'unlocked' : 'locked'}">
                <div class="achievement-icon">${achievement.icon}</div>
                <div class="achievement-name">${achievement.name}</div>
                <div class="achievement-desc">${achievement.desc}</div>
                ${achievement.unlocked && achievement.unlockDate ? `
                    <div class="achievement-date">
                        解锁于 ${new Date(achievement.unlockDate).toLocaleDateString('zh-CN')}
                    </div>
                ` : ''}
            </div>
        `).join('');
    }

    renderActivities() {
        const list = document.getElementById('activityList');
        if (!list) return;

        if (this.activities.length === 0) {
            list.innerHTML = '<div class="activity-item activity-empty"><p>暂无最近活动</p></div>';
            return;
        }

        const typeIcons = {
            add: '➕',
            delete: '🗑️',
            complete: '🎉',
            start: '📖',
            general: '📝'
        };

        list.innerHTML = this.activities.slice(0, 10).map(activity => {
            const timeAgo = this.getTimeAgo(new Date(activity.timestamp));
            return `
                <div class="activity-item">
                    <span class="activity-icon">${typeIcons[activity.type] || typeIcons.general}</span>
                    <div class="activity-content">
                        <p class="activity-text">${activity.text}</p>
                        <span class="activity-time">${timeAgo}</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    getTimeAgo(date) {
        const seconds = Math.floor((new Date() - date) / 1000);
        
        if (seconds < 60) return '刚刚';
        if (seconds < 3600) return `${Math.floor(seconds / 60)} 分钟前`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)} 小时前`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)} 天前`;
        return date.toLocaleDateString('zh-CN');
    }

    async exportData() {
        const data = {
            version: '1.0',
            exportDate: new Date().toISOString(),
            profile: this.profile,
            books: bookManager?.books || [],
            activities: this.activities,
            achievements: this.achievements.filter(a => a.unlocked).map(a => a.id)
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `我的书架备份_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.json`;
        a.click();
        URL.revokeObjectURL(url);

        ToastManager.show('数据导出成功！💾', 'success');
    }

    async importData(event) {
        const file = event.target.files[0];
        if (!file) return;

        const confirmed = await ConfirmDialog.show({
            icon: '📥',
            title: '导入数据',
            message: '导入将覆盖当前所有数据，确定要继续吗？'
        });

        if (!confirmed) {
            event.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);

                if (data.books) {
                    bookManager.books = data.books;
                    bookManager.saveBooks();
                }

                if (data.profile) {
                    this.profile = data.profile;
                    this.saveProfile();
                }

                if (data.activities) {
                    this.activities = data.activities;
                    this.saveActivities();
                }

                if (data.achievements) {
                    localStorage.setItem('myBookshelf_achievements', JSON.stringify(data.achievements));
                    this.achievements = this.loadAchievements();
                }

                this.updateProfileUI();
                this.updateDashboard();
                bookManager?.render();

                ToastManager.show('数据导入成功！🎉', 'success');
            } catch (error) {
                console.error('Import error:', error);
                ToastManager.show('导入失败，文件格式错误', 'error');
            }
        };

        reader.readAsText(file);
        event.target.value = '';
    }

    async clearAllData() {
        const confirmed = await ConfirmDialog.show({
            icon: '⚠️',
            title: '清空所有数据',
            message: '此操作将删除所有书籍、个人资料和活动记录，且无法恢复！确定要继续吗？'
        });

        if (!confirmed) return;

        localStorage.removeItem('myBookshelf');
        localStorage.removeItem('myBookshelf_profile');
        localStorage.removeItem('myBookshelf_activities');
        localStorage.removeItem('myBookshelf_achievements');

        bookManager.books = [];
        this.profile = { name: '阅读爱好者', bio: '热爱阅读，享受知识带来的快乐 ✨', joinDate: new Date().toISOString() };
        this.activities = [];
        this.achievements = this.loadAchievements();

        this.saveProfile();
        this.updateProfileUI();
        this.updateDashboard();
        bookManager?.render();

        ToastManager.show('所有数据已清空', 'warning');
    }
}

let profileManager;

document.addEventListener('DOMContentLoaded', () => {
    navigationManager = new NavigationManager();
    bookManager = new BookManager();
    profileManager = new ProfileManager();
});