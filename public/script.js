// State
let images = [];
let selectedFiles = [];
let uploadType = 'single';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadImages();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Drag and drop
    const dropArea = document.getElementById('dropArea');
    if (dropArea) {
        dropArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropArea.style.borderColor = '#4361ee';
            dropArea.style.backgroundColor = '#f8fafc';
        });

        dropArea.addEventListener('dragleave', () => {
            dropArea.style.borderColor = '#e2e8f0';
            dropArea.style.backgroundColor = 'white';
        });

        dropArea.addEventListener('drop', (e) => {
            e.preventDefault();
            dropArea.style.borderColor = '#e2e8f0';
            dropArea.style.backgroundColor = 'white';
            
            const files = Array.from(e.dataTransfer.files).filter(file => 
                file.type.startsWith('image/')
            );
            
            handleSelectedFiles(files);
        });
    }

    // File input
    const fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            handleSelectedFiles(Array.from(e.target.files));
        });
    }

    // Folder input
    const folderInput = document.getElementById('folderInput');
    if (folderInput) {
        folderInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files).filter(file => 
                file.type.startsWith('image/')
            );
            uploadType = 'bulk';
            handleSelectedFiles(files);
            showUploadModal('bulk');
        });
    }

    // Search
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('keyup', searchImages);
    }

    // Filter
    const filterSelect = document.getElementById('filterSelect');
    if (filterSelect) {
        filterSelect.addEventListener('change', (e) => {
            filterImages(e.target.value);
        });
    }
}

// Show upload modal
function showUploadModal(type = 'single') {
    uploadType = type;
    const modal = document.getElementById('uploadModal');
    const title = document.getElementById('modalTitle');
    
    title.textContent = type === 'single' ? 'Upload Single Image' : 'Bulk Upload Images';
    modal.classList.add('show');
    
    resetUpload();
}

// Close modal
function closeModal() {
    document.getElementById('uploadModal').classList.remove('show');
    resetUpload();
}

// Reset upload
function resetUpload() {
    selectedFiles = [];
    document.getElementById('previewArea').innerHTML = '';
    document.getElementById('previewSection').style.display = 'none';
    document.getElementById('fileInput').value = '';
    document.getElementById('fileCount').textContent = '0 files';
}

// Handle selected files
function handleSelectedFiles(files) {
    if (files.length === 0) return;
    
    if (uploadType === 'single' && files.length > 1) {
        alert('Please select only one image for single upload');
        return;
    }
    
    if (files.length > 20) {
        alert('Maximum 20 files allowed');
        files = files.slice(0, 20);
    }
    
    selectedFiles = uploadType === 'single' ? [files[0]] : files;
    showPreview();
}

// Show preview
function showPreview() {
    const previewArea = document.getElementById('previewArea');
    const previewSection = document.getElementById('previewSection');
    const fileCount = document.getElementById('fileCount');
    
    previewArea.innerHTML = '';
    previewSection.style.display = 'block';
    
    selectedFiles.forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const previewItem = document.createElement('div');
            previewItem.className = 'preview-item';
            previewItem.innerHTML = `
                <img src="${e.target.result}" alt="Preview">
                <button class="remove-file" onclick="removeFile(${index})">
                    <i class="fas fa-times"></i>
                </button>
            `;
            previewArea.appendChild(previewItem);
        };
        reader.readAsDataURL(file);
    });
    
    fileCount.textContent = `${selectedFiles.length} file${selectedFiles.length !== 1 ? 's' : ''}`;
}

// Remove file from selection
function removeFile(index) {
    selectedFiles.splice(index, 1);
    if (selectedFiles.length === 0) {
        document.getElementById('previewSection').style.display = 'none';
    } else {
        showPreview();
    }
}

// Upload files
async function uploadFiles() {
    if (selectedFiles.length === 0) {
        alert('Please select files to upload');
        return;
    }
    
    const formData = new FormData();
    selectedFiles.forEach(file => {
        formData.append('images', file);
    });
    
    const endpoint = uploadType === 'single' ? '/api/upload/single' : '/api/upload/bulk';
    
    showProgress(true);
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert(`Successfully uploaded ${uploadType === 'single' ? '1' : result.count} image(s)`);
            closeModal();
            loadImages();
            updateStats();
        } else {
            alert('Upload failed: ' + result.error);
        }
    } catch (error) {
        alert('Upload failed: ' + error.message);
    } finally {
        showProgress(false);
    }
}

// Show/hide progress
function showProgress(show) {
    const toast = document.getElementById('progressToast');
    const progressFill = document.getElementById('progressFill');
    
    if (show) {
        toast.style.display = 'block';
        let progress = 0;
        const interval = setInterval(() => {
            progress += 2;
            progressFill.style.width = progress + '%';
            
            if (progress >= 100) {
                clearInterval(interval);
            }
        }, 50);
    } else {
        setTimeout(() => {
            toast.style.display = 'none';
            progressFill.style.width = '0%';
        }, 500);
    }
}

// Load images
async function loadImages() {
    const gallery = document.getElementById('gallery');
    gallery.innerHTML = `
        <div class="loading-state">
            <div class="spinner"></div>
            <p>Loading your images...</p>
        </div>
    `;
    
    try {
        const response = await fetch('/api/images');
        images = await response.json();
        
        if (images.length === 0) {
            gallery.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-images"></i>
                    <h3>No images yet</h3>
                    <p>Start by uploading your first image</p>
                    <button class="btn btn-primary" onclick="showUploadModal()">
                        <i class="fas fa-upload"></i> Upload Now
                    </button>
                </div>
            `;
            return;
        }
        
        displayImages(images);
        updateStats();
    } catch (error) {
        gallery.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle"></i>
                <h3>Error loading images</h3>
                <p>Please try again later</p>
            </div>
        `;
    }
}

// Display images
function displayImages(imagesToShow) {
    const gallery = document.getElementById('gallery');
    gallery.className = 'gallery grid-view';
    
    gallery.innerHTML = imagesToShow.map(image => `
        <div class="gallery-item">
            <img src="${image.thumbnail || image.path}" alt="${image.filename}" 
                 onclick="viewImage('${image.path}')">
            <div class="item-info">
                <div class="item-name" title="${image.filename}">
                    ${image.filename.length > 20 ? image.filename.substring(0,20) + '...' : image.filename}
                </div>
                <div class="item-meta">
                    <span>${(image.size / 1024).toFixed(2)} KB</span>
                    <span>${new Date(image.uploaded).toLocaleDateString()}</span>
                </div>
                <div class="item-actions">
                    <button class="item-action" onclick="downloadImage('${image.path}', '${image.filename}')">
                        <i class="fas fa-download"></i>
                    </button>
                    <button class="item-action" onclick="copyImageLink('${image.path}')">
                        <i class="fas fa-link"></i>
                    </button>
                    <button class="item-action delete" onclick="deleteImage('${image.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// Search images
function searchImages() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    
    if (!searchTerm) {
        displayImages(images);
        return;
    }
    
    const filtered = images.filter(image => 
        image.filename.toLowerCase().includes(searchTerm)
    );
    
    displayImages(filtered);
}

// Filter images
function filterImages(filter) {
    if (filter === 'all') {
        displayImages(images);
        return;
    }
    
    const now = new Date();
    const filtered = images.filter(image => {
        const uploadDate = new Date(image.uploaded);
        const diffTime = now - uploadDate;
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        
        if (filter === 'today') return diffDays < 1;
        if (filter === 'week') return diffDays < 7;
        if (filter === 'month') return diffDays < 30;
        return true;
    });
    
    displayImages(filtered);
}

// View image
function viewImage(path) {
    window.open(path, '_blank');
}

// Download image
function downloadImage(path, filename) {
    fetch(path)
        .then(response => response.blob())
        .then(blob => {
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        })
        .catch(error => {
            alert('Error downloading image: ' + error.message);
        });
}

// Copy image link
function copyImageLink(path) {
    const url = window.location.origin + path;
    navigator.clipboard.writeText(url)
        .then(() => {
            alert('Link copied to clipboard!');
        })
        .catch(() => {
            alert('Failed to copy link');
        });
}

// Delete image
async function deleteImage(id) {
    if (!confirm('Are you sure you want to delete this image?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/images/${id}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadImages();
            updateStats();
        } else {
            alert('Delete failed: ' + result.error);
        }
    } catch (error) {
        alert('Delete failed: ' + error.message);
    }
}

// Update statistics
function updateStats() {
    // Total images
    document.getElementById('totalImages').textContent = images.length;
    
    // Total size
    const totalSizeBytes = images.reduce((sum, img) => sum + img.size, 0);
    const totalSizeMB = (totalSizeBytes / (1024 * 1024)).toFixed(2);
    document.getElementById('totalSize').textContent = totalSizeMB + ' MB';
    
    // Update storage bar
    const storagePercent = Math.min((totalSizeBytes / (100 * 1024 * 1024)) * 100, 100);
    document.getElementById('storageFill').style.width = storagePercent + '%';
    document.getElementById('storageUsed').textContent = `${totalSizeMB} MB / 100 MB`;
    
    // Today's uploads
    const today = new Date().toDateString();
    const todayUploads = images.filter(img => 
        new Date(img.uploaded).toDateString() === today
    ).length;
    document.getElementById('todayUploads').textContent = todayUploads;
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('uploadModal');
    if (event.target === modal) {
        closeModal();
    }
};