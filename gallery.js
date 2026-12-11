
document.addEventListener('DOMContentLoaded', () => {
    // เลือกรูปภาพทั้งหมดใน Gallery
    const galleryImages = Array.from(
        document.querySelectorAll('.gallery-item img')
    ).filter(img => img.complete
        ? img.naturalWidth > 0
        : true
    );

    // เชื่อมต่อองค์ประกอบ Lightbox
    const lightbox = document.getElementById('image-lightbox');
    const lightboxImage = document.getElementById('lightbox-image');
    const closeButton = document.getElementById('lightbox-close');
    const prevButton = document.getElementById('lightbox-prev');
    const nextButton = document.getElementById('lightbox-next');
    const counter = document.getElementById('lightbox-counter');

    // ตรวจสอบว่ามีองค์ประกอบครบหรือไม่
    if (
        !lightbox ||
        !lightboxImage ||
        !closeButton ||
        !prevButton ||
        !nextButton ||
        !counter
    ) {
        console.error('ไม่พบองค์ประกอบ Lightbox ใน index.html');
        return;
    }

    let currentIndex = 0;

    // แสดงรูปภาพตามลำดับ
    function showImage(index) {
        if (galleryImages.length === 0) return;

        currentIndex =
            (index + galleryImages.length) % galleryImages.length;

        const selectedImage = galleryImages[currentIndex];

        lightboxImage.src = selectedImage.src;
        lightboxImage.alt = selectedImage.alt;

        counter.textContent =
            `${currentIndex + 1} / ${galleryImages.length}`;
    }

    // เปิดภาพเต็มหน้าจอ
    function openLightbox(index) {
        if (galleryImages.length === 0) return;

        showImage(index);

        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';

        closeButton.focus();
    }

    // ปิดภาพเต็มหน้าจอ
    function closeLightbox() {
        lightbox.hidden = true;
        lightboxImage.src = '';
        document.body.style.overflow = '';
    }

    // คลิกภาพเพื่อเปิด
    galleryImages.forEach((img, index) => {
        img.addEventListener('click', () => {
            openLightbox(index);
        });
    });

    // ปุ่มปิด
    closeButton.addEventListener('click', closeLightbox);

    // ปุ่มภาพก่อนหน้า
    prevButton.addEventListener('click', () => {
        showImage(currentIndex - 1);
    });

    // ปุ่มภาพถัดไป
    nextButton.addEventListener('click', () => {
        showImage(currentIndex + 1);
    });

    // คลิกพื้นหลังเพื่อปิด
    lightbox.addEventListener('click', event => {
        if (event.target === lightbox) {
            closeLightbox();
        }
    });

    // ควบคุมด้วยคีย์บอร์ด
    document.addEventListener('keydown', event => {
        if (lightbox.hidden) return;

        if (event.key === 'Escape') {
            closeLightbox();
        }

        if (event.key === 'ArrowLeft') {
            showImage(currentIndex - 1);
        }

        if (event.key === 'ArrowRight') {
            showImage(currentIndex + 1);
        }
    });

    // รองรับการปัดซ้าย-ขวาบนมือถือ
    let touchStartX = 0;

    lightbox.addEventListener('touchstart', event => {
        touchStartX = event.changedTouches[0].screenX;
    }, { passive: true });

    lightbox.addEventListener('touchend', event => {
        const touchEndX = event.changedTouches[0].screenX;
        const difference = touchEndX - touchStartX;

        if (Math.abs(difference) < 50) return;

        if (difference > 0) {
            showImage(currentIndex - 1);
        } else {
            showImage(currentIndex + 1);
        }
    }, { passive: true });

});
