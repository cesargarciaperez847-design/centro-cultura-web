// Configuración y estado global
const CONFIG = {
    ADMIN_PASSWORD: "CPS*2025",
    STORAGE_KEY: "csc-publications",
    VERSION: "1.0.0"
};

class CentroCulturaApp {
    constructor() {
        this.publications = [];
        this.isAdmin = false;
        this.currentPublicationId = null;
        this.publicationToDelete = null;

        this.initializeApp();
    }

    initializeApp() {
        this.loadPublications();
        this.setupEventListeners();
        this.checkAdminStatus();

        console.log('✅ Centro de Superación para la Cultura - App inicializada');
    }

    // ===== GESTIÓN DE PUBLICACIONES =====
    loadPublications() {
        const stored = localStorage.getItem(CONFIG.STORAGE_KEY);
        this.publications = stored ? JSON.parse(stored) : [];
        this.renderPublications();
    }

    savePublications() {
        localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(this.publications));
    }

    createPublication(title, summary, content, imageData = null) {
        const newPublication = {
            id: Date.now(),
            title,
            summary,
            content,
            image: imageData,
            date: new Date().toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            }),
            timestamp: Date.now()
        };

        this.publications.unshift(newPublication);
        this.savePublications();
        this.renderPublications();
        this.showNotification('Publicación creada exitosamente', 'success');
    }

    updatePublication(id, title, summary, content, imageData = null) {
        const publicationIndex = this.publications.findIndex(pub => pub.id === id);

        if (publicationIndex !== -1) {
            this.publications[publicationIndex] = {
                ...this.publications[publicationIndex],
                title,
                summary,
                content,
                date: new Date().toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                }),
                timestamp: Date.now()
            };

            if (imageData) {
                this.publications[publicationIndex].image = imageData;
            }

            this.savePublications();
            this.renderPublications();
            this.showNotification('Publicación actualizada exitosamente', 'success');
        }
    }

    deletePublication(id) {
        this.publications = this.publications.filter(pub => pub.id !== id);
        this.savePublications();
        this.renderPublications();
        this.hideFullPublication();
        this.showNotification('Publicación eliminada exitosamente', 'success');
    }

    // ===== RENDERIZADO =====
    renderPublications() {
            const grid = document.getElementById('publications-grid');
            const emptyState = document.getElementById('empty-state');

            if (this.publications.length === 0) {
                grid.innerHTML = '';
                grid.appendChild(emptyState);
                emptyState.style.display = 'block';
                return;
            }

            emptyState.style.display = 'none';

            grid.innerHTML = this.publications.map(publication => `
            <div class="publication-card" data-id="${publication.id}">
                <div class="publication-image ${publication.image ? '' : 'placeholder'}">
                    ${publication.image ? 
                        `<img src="${publication.image}" alt="${publication.title}" loading="lazy">` : 
                        `<i class="fas fa-newspaper"></i>`
                    }
                </div>
                <div class="publication-content">
                    <h3 class="publication-title">${this.escapeHtml(publication.title)}</h3>
                    <p class="publication-summary">${this.escapeHtml(publication.summary)}</p>
                    <div class="publication-meta">
                        <span class="publication-date">
                            <i class="far fa-calendar"></i> ${publication.date}
                        </span>
                        ${this.isAdmin ? `
                            <div class="publication-actions">
                                <button class="btn btn-small btn-primary" onclick="app.editPublication(${publication.id})">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn btn-small btn-danger" onclick="app.openDeleteModal(${publication.id})">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `).join('');

        // Agregar event listeners para las tarjetas
        grid.querySelectorAll('.publication-card').forEach(card => {
            if (!this.isAdmin) {
                card.addEventListener('click', (e) => {
                    if (!e.target.closest('.publication-actions')) {
                        const id = parseInt(card.dataset.id);
                        this.showFullPublication(id);
                    }
                });
            }
        });
    }

    showFullPublication(id) {
        const publication = this.publications.find(pub => pub.id === id);
        if (!publication) return;

        const fullSection = document.getElementById('publication-full');
        fullSection.innerHTML = `
            <button class="btn btn-secondary" onclick="app.hideFullPublication()" style="margin-bottom: 2rem;">
                <i class="fas fa-arrow-left"></i> Volver a la lista
            </button>
            
            ${publication.image ? `<img src="${publication.image}" alt="${publication.title}">` : ''}
            
            <h1 class="publication-title">${this.escapeHtml(publication.title)}</h1>
            
            <div class="publication-meta" style="margin-bottom: 2rem;">
                <span class="publication-date">
                    <i class="far fa-calendar"></i> Publicado: ${publication.date}
                </span>
            </div>
            
            <div class="publication-content">
                ${this.formatContent(publication.content)}
            </div>
            
            ${this.isAdmin ? `
                <div class="publication-actions" style="margin-top: 2rem;">
                    <button class="btn btn-primary" onclick="app.editPublication(${publication.id})">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="btn btn-danger" onclick="app.openDeleteModal(${publication.id})">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            ` : ''}
        `;

        fullSection.style.display = 'block';
        fullSection.scrollIntoView({ behavior: 'smooth' });
    }

    hideFullPublication() {
        document.getElementById('publication-full').style.display = 'none';
    }

    // ===== ADMINISTRACIÓN =====
    loginAdmin(password) {
        if (password === CONFIG.ADMIN_PASSWORD) {
            this.isAdmin = true;
            localStorage.setItem('csc-admin', 'true');
            this.updateAdminUI();
            this.showNotification('Modo administrador activado', 'success');
            return true;
        } else {
            this.showNotification('Contraseña incorrecta', 'error');
            return false;
        }
    }

    logoutAdmin() {
        this.isAdmin = false;
        localStorage.removeItem('csc-admin');
        this.updateAdminUI();
        this.resetForm();
        this.showNotification('Sesión de administrador cerrada', 'info');
    }

    checkAdminStatus() {
        const isAdmin = localStorage.getItem('csc-admin') === 'true';
        if (isAdmin) {
            this.isAdmin = true;
            this.updateAdminUI();
        }
    }

    updateAdminUI() {
        const adminPanel = document.getElementById('admin-panel');
        const adminLogin = document.getElementById('admin-login');
        const adminLogout = document.getElementById('admin-logout');
        const passwordInput = document.getElementById('admin-password');

        if (this.isAdmin) {
            adminPanel.style.display = 'block';
            adminLogin.style.display = 'none';
            adminLogout.style.display = 'block';
            passwordInput.style.display = 'none';
            passwordInput.value = '';
        } else {
            adminPanel.style.display = 'none';
            adminLogin.style.display = 'block';
            adminLogout.style.display = 'none';
            passwordInput.style.display = 'block';
        }

        this.renderPublications();
    }

    // ===== GESTIÓN DE FORMULARIOS =====
    setupEventListeners() {
        // Login/Logout
        document.getElementById('admin-login').addEventListener('click', () => {
            const password = document.getElementById('admin-password').value;
            this.loginAdmin(password);
        });

        document.getElementById('admin-logout').addEventListener('click', () => {
            this.logoutAdmin();
        });

        // Formulario de publicación
        document.getElementById('publication-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleFormSubmit();
        });

        document.getElementById('cancel-edit').addEventListener('click', () => {
            this.resetForm();
        });

        // Imagen
        document.getElementById('publication-image').addEventListener('change', (e) => {
            this.handleImageUpload(e.target.files[0]);
        });

        document.getElementById('remove-image').addEventListener('click', () => {
            this.removeImagePreview();
        });

        // Modal de eliminación
        document.getElementById('confirm-delete').addEventListener('click', () => {
            this.confirmDelete();
        });

        document.getElementById('cancel-delete').addEventListener('click', () => {
            this.closeDeleteModal();
        });

        document.querySelector('.close-modal').addEventListener('click', () => {
            this.closeDeleteModal();
        });

        // Enter en contraseña
        document.getElementById('admin-password').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.loginAdmin(e.target.value);
            }
        });

        // Enlace de administración en footer
        document.getElementById('admin-link').addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('admin-panel').scrollIntoView({ behavior: 'smooth' });
        });
    }

    handleFormSubmit() {
        const title = document.getElementById('publication-title').value.trim();
        const summary = document.getElementById('publication-summary').value.trim();
        const content = document.getElementById('publication-content').value.trim();
        const imageData = document.getElementById('preview-img').src || null;

        if (!title || !summary || !content) {
            this.showNotification('Por favor, completa todos los campos requeridos', 'error');
            return;
        }

        if (this.currentPublicationId) {
            this.updatePublication(this.currentPublicationId, title, summary, content, imageData);
        } else {
            this.createPublication(title, summary, content, imageData);
        }

        this.resetForm();
    }

    handleImageUpload(file) {
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            this.showNotification('Por favor, selecciona un archivo de imagen válido', 'error');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            this.showNotification('La imagen no debe superar los 5MB', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            document.getElementById('preview-img').src = e.target.result;
            document.getElementById('image-preview').style.display = 'block';
        };
        reader.readAsDataURL(file);
    }

    removeImagePreview() {
        document.getElementById('preview-img').src = '';
        document.getElementById('image-preview').style.display = 'none';
        document.getElementById('publication-image').value = '';
    }

    editPublication(id) {
        const publication = this.publications.find(pub => pub.id === id);
        if (!publication) return;

        document.getElementById('publication-id').value = publication.id;
        document.getElementById('publication-title').value = publication.title;
        document.getElementById('publication-summary').value = publication.summary;
        document.getElementById('publication-content').value = publication.content;

        if (publication.image) {
            document.getElementById('preview-img').src = publication.image;
            document.getElementById('image-preview').style.display = 'block';
        } else {
            this.removeImagePreview();
        }

        this.currentPublicationId = publication.id;
        document.getElementById('submit-publication').innerHTML = '<i class="fas fa-save"></i> Actualizar Publicación';
        document.getElementById('cancel-edit').style.display = 'inline-block';

        document.getElementById('admin-panel').scrollIntoView({ behavior: 'smooth' });
    }

    resetForm() {
        document.getElementById('publication-form').reset();
        document.getElementById('publication-id').value = '';
        this.currentPublicationId = null;
        this.removeImagePreview();
        document.getElementById('submit-publication').innerHTML = '<i class="fas fa-paper-plane"></i> Publicar';
        document.getElementById('cancel-edit').style.display = 'none';
    }

    // ===== MODAL DE ELIMINACIÓN =====
    openDeleteModal(id) {
        this.publicationToDelete = id;
        document.getElementById('delete-modal').style.display = 'flex';
    }

    closeDeleteModal() {
        this.publicationToDelete = null;
        document.getElementById('delete-modal').style.display = 'none';
    }

    confirmDelete() {
        if (this.publicationToDelete) {
            this.deletePublication(this.publicationToDelete);
            this.closeDeleteModal();
        }
    }

    // ===== UTILIDADES =====
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification ${type} show`;
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 4000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    formatContent(content) {
        return content.replace(/\n/g, '<br>');
    }
}

// Inicializar la aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.app = new CentroCulturaApp();
});

// Manejar errores globales
window.addEventListener('error', (e) => {
    console.error('Error en la aplicación:', e.error);
});