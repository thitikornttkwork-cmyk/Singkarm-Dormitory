
import { supabase } from './supabase.js';

/* =====================================
   ELEMENTS
===================================== */

const roomList = document.getElementById('room-list');

const bookingModal = document.getElementById('booking-modal');
const bookingForm = document.getElementById('booking-form');

const bookingFormContainer = document.getElementById('booking-form-container');
const bookingSuccess = document.getElementById('booking-success');

const closeBookingButton = document.getElementById('close-booking');
const finishBookingButton = document.getElementById('finish-booking');

const bookingError = document.getElementById('booking-error');
const bookingSubmit = document.getElementById('booking-submit');

const selectedRoomNumber = document.getElementById('selected-room-number');
const selectedRoomPrice = document.getElementById('selected-room-price');

const checkInInput = document.getElementById('check-in');
const checkOutInput = document.getElementById('check-out');

const searchCheckIn = document.getElementById('search-check-in');
const searchCheckOut = document.getElementById('search-check-out');
const searchButton = document.getElementById('search-availability');
const availabilityMessage = document.getElementById('availability-message');

let roomsData = [];
let selectedRoom = null;
let availableRoomIds = new Set();

let searchedCheckIn = '';
let searchedCheckOut = '';


/* =====================================
   HELPERS
===================================== */

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => {
        const entities = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };

        return entities[character];
    });
}

function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function generateBookingCode() {
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    const randomValues = new Uint8Array(6);
    crypto.getRandomValues(randomValues);

    let randomCode = '';

    for (const value of randomValues) {
        randomCode += characters[value % characters.length];
    }

    const dateCode = getLocalDateString().replaceAll('-', '');

    return `SG-${dateCode}-${randomCode}`;
}

function formatPrice(price) {
    return Number(price).toLocaleString('th-TH');
}


/* =====================================
   LOAD ROOMS
===================================== */

async function loadRooms() {
    roomList.innerHTML = '<p>กำลังโหลดข้อมูลห้องพัก...</p>';

    const { data: rooms, error } = await supabase
        .from('rooms')
        .select('id, room_number, floor, monthly_price, status')
        .order('id', { ascending: true });

    if (error) {
        console.error('Room loading error:', error);
        roomList.innerHTML = '<p>ไม่สามารถโหลดข้อมูลห้องพักได้</p>';
        return;
    }

    roomsData = rooms || [];

    if (!roomsData.length) {
        roomList.innerHTML = '<p>ยังไม่มีข้อมูลห้องพัก</p>';
        return;
    }

    renderRooms();
}


/* =====================================
   SEARCH AVAILABLE ROOMS
===================================== */

async function searchAvailableRooms() {
    const checkIn = searchCheckIn.value;
    const checkOut = searchCheckOut.value;

    availabilityMessage.textContent = '';

    if (!checkIn || !checkOut) {
        availabilityMessage.textContent =
            'กรุณาเลือกวันเข้าพักและวันออก';
        return;
    }

    if (checkIn < getLocalDateString()) {
        availabilityMessage.textContent =
            'วันที่เข้าพักต้องไม่เป็นวันที่ผ่านมาแล้ว';
        return;
    }

    if (checkOut <= checkIn) {
        availabilityMessage.textContent =
            'วันที่ออกต้องอยู่หลังวันที่เข้าพัก';
        return;
    }

    searchButton.disabled = true;
    searchButton.textContent = 'กำลังตรวจสอบ...';

    roomList.innerHTML = '<p>กำลังตรวจสอบห้องว่าง...</p>';

    try {
        const { data, error } = await supabase.rpc(
            'get_available_rooms',
            {
                p_check_in: checkIn,
                p_check_out: checkOut
            }
        );

        if (error) {
            console.error('Availability search error:', error);
            throw error;
        }

        availableRoomIds = new Set(
            (data || []).map(room => Number(room.id))
        );

        searchedCheckIn = checkIn;
        searchedCheckOut = checkOut;

        renderRooms();

        availabilityMessage.textContent =
            availableRoomIds.size > 0
                ? `พบห้องว่าง ${availableRoomIds.size} ห้อง`
                : 'ไม่พบห้องว่างในช่วงวันที่เลือก';

    } catch (error) {
        console.error(error);

        availableRoomIds.clear();
        searchedCheckIn = '';
        searchedCheckOut = '';

        roomList.innerHTML =
            '<p>ตรวจสอบห้องว่างไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>';

        availabilityMessage.textContent =
            'เกิดข้อผิดพลาดในการตรวจสอบ กรุณาลองใหม่';

    } finally {
        searchButton.disabled = false;
        searchButton.textContent = 'ค้นหาห้องว่าง';
    }
}


/* =====================================
   RENDER ROOM CARDS
===================================== */

function renderRooms() {
    if (!searchedCheckIn || !searchedCheckOut) {
        roomList.innerHTML =
            '<p>กรุณาเลือกวันที่เข้าพักและกดค้นหาห้องว่างก่อน</p>';
        return;
    }

    roomList.innerHTML = roomsData.map(room => {
        const roomId = Number(room.id);

        const isMaintenance = room.status === 'maintenance';
        const isOccupied = room.status === 'occupied';

        const isAvailable =
            room.status === 'available' &&
            availableRoomIds.has(roomId);

        const roomNumber = escapeHTML(room.room_number);

        const floorText = Number(room.floor) === 1
            ? 'ชั้นล่าง'
            : 'ชั้นบน';

        const price = formatPrice(room.monthly_price);

        let statusText = 'ว่าง';
        let buttonText = 'จองห้องนี้';

        if (isMaintenance) {
            statusText = 'ปิดปรับปรุง';
            buttonText = 'ปิดปรับปรุง';
        } else if (isOccupied) {
            statusText = 'ไม่พร้อมให้จอง';
            buttonText = 'ไม่พร้อมให้จอง';
        } else if (!isAvailable) {
            statusText = 'ไม่ว่างในช่วงวันที่เลือก';
            buttonText = 'ห้องไม่ว่าง';
        }

        return `
            <article class="room-card">

                <div class="room-number">
                    ห้อง ${roomNumber}
                </div>

                <div class="room-floor">
                    ${floorText}
                </div>

                <div class="room-price">
                    ${price}
                    <small>บาท / เดือน</small>
                </div>

                <p class="room-description">
                    ห้องพักพร้อมเตียงและเครื่องปรับอากาศ
                </p>

                <span class="room-status ${isAvailable ? '' : 'unavailable'}">
                    ${statusText}
                </span>

                <button
                    type="button"
                    class="room-book-button"
                    data-room-id="${escapeHTML(room.id)}"
                    ${isAvailable ? '' : 'disabled'}
                >
                    ${buttonText}
                </button>

            </article>
        `;
    }).join('');
}


/* =====================================
   OPEN BOOKING MODAL
===================================== */

function openBookingModal(room) {
    selectedRoom = room;

    selectedRoomNumber.textContent = `ห้อง ${room.room_number}`;
    selectedRoomPrice.textContent = formatPrice(room.monthly_price);

    bookingForm.reset();
    bookingError.textContent = '';

    bookingFormContainer.hidden = false;
    bookingSuccess.hidden = true;

    checkInInput.min = getLocalDateString();
    checkOutInput.min = searchedCheckIn;

    checkInInput.value = searchedCheckIn;
    checkOutInput.value = searchedCheckOut;

    bookingModal.hidden = false;
    document.body.style.overflow = 'hidden';
}


/* =====================================
   CLOSE BOOKING MODAL
===================================== */

function closeBookingModal() {
    bookingModal.hidden = true;
    document.body.style.overflow = '';

    selectedRoom = null;

    bookingForm.reset();
    bookingError.textContent = '';

    bookingFormContainer.hidden = false;
    bookingSuccess.hidden = true;
}


/* =====================================
   DATE SEARCH EVENTS
===================================== */

searchCheckIn.min = getLocalDateString();
searchCheckOut.min = getLocalDateString();

searchCheckIn.addEventListener('change', () => {
    searchCheckOut.min =
        searchCheckIn.value || getLocalDateString();

    if (
        searchCheckOut.value &&
        searchCheckOut.value <= searchCheckIn.value
    ) {
        searchCheckOut.value = '';
    }
});

searchButton.addEventListener('click', searchAvailableRooms);


/* =====================================
   ROOM BUTTON EVENTS
===================================== */

roomList.addEventListener('click', event => {
    const button = event.target.closest('.room-book-button');

    if (!button || button.disabled) return;

    const roomId = Number(button.dataset.roomId);

    const room = roomsData.find(
        item => Number(item.id) === roomId
    );

    if (!room || !availableRoomIds.has(roomId)) {
        alert('กรุณาค้นหาห้องว่างใหม่อีกครั้ง');
        return;
    }

    openBookingModal(room);
});


/* =====================================
   BOOKING DATE VALIDATION
===================================== */

checkInInput.addEventListener('change', () => {
    const checkIn = checkInInput.value;

    checkOutInput.min = checkIn || getLocalDateString();

    if (
        checkOutInput.value &&
        checkOutInput.value <= checkIn
    ) {
        checkOutInput.value = '';
    }
});


/* =====================================
   SUBMIT BOOKING
===================================== */

bookingForm.addEventListener('submit', async event => {
    event.preventDefault();

    if (!selectedRoom) {
        bookingError.textContent =
            'กรุณาเลือกห้องพักอีกครั้ง';
        return;
    }

    const customerName = document
        .getElementById('customer-name')
        .value.trim();

    const phone = document
        .getElementById('customer-phone')
        .value.trim();

    const gender = document
        .getElementById('customer-gender')
        .value;

    const guestCount = Number(
        document.getElementById('guest-count').value
    );

    const checkIn = checkInInput.value;
    const checkOut = checkOutInput.value;

    const allowedGenders = [
        'male',
        'female',
        'other',
        'prefer_not_to_say'
    ];

    if (
        !customerName ||
        !phone ||
        !gender ||
        !checkIn ||
        !checkOut
    ) {
        bookingError.textContent =
            'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน';
        return;
    }

    if (!allowedGenders.includes(gender)) {
        bookingError.textContent =
            'กรุณาเลือกข้อมูลเพศให้ถูกต้อง';
        return;
    }

    if (!/^[0-9+\-\s()]{8,20}$/.test(phone)) {
        bookingError.textContent =
            'กรุณาตรวจสอบเบอร์โทรศัพท์';
        return;
    }

    if (
        !Number.isInteger(guestCount) ||
        guestCount < 1 ||
        guestCount > 20
    ) {
        bookingError.textContent =
            'จำนวนผู้เข้าพักต้องอยู่ระหว่าง 1–20 คน';
        return;
    }

    if (checkIn < getLocalDateString()) {
        bookingError.textContent =
            'วันที่เข้าพักต้องไม่เป็นวันที่ผ่านมาแล้ว';
        return;
    }

    if (checkOut <= checkIn) {
        bookingError.textContent =
            'วันที่ออกต้องอยู่หลังวันที่เข้าพัก';
        return;
    }

    if (
        checkIn !== searchedCheckIn ||
        checkOut !== searchedCheckOut
    ) {
        bookingError.textContent =
            'วันที่เข้าพักเปลี่ยนไป กรุณาปิดหน้าต่างแล้วค้นหาห้องว่างใหม่';
        return;
    }

    if (![1, 2].includes(Number(selectedRoom.floor))) {
        bookingError.textContent =
            'ไม่พบข้อมูลชั้นของห้องพัก กรุณาติดต่อเจ้าหน้าที่';
        return;
    }

    bookingSubmit.disabled = true;
    bookingSubmit.textContent = 'กำลังตรวจสอบ...';
    bookingError.textContent = '';

    try {
        // ตรวจสอบห้องว่างซ้ำก่อนส่งคำขอ
        const { data: latestAvailable, error: availabilityError } =
            await supabase.rpc('get_available_rooms', {
                p_check_in: checkIn,
                p_check_out: checkOut
            });

        if (availabilityError) {
            throw availabilityError;
        }

        const stillAvailable = (latestAvailable || []).some(
            room => Number(room.id) === Number(selectedRoom.id)
        );

        if (!stillAvailable) {
            availableRoomIds = new Set(
                (latestAvailable || []).map(room => Number(room.id))
            );

            renderRooms();

            throw new Error(
                'ขออภัย ห้องนี้ถูกจองไปแล้ว กรุณาเลือกห้องอื่น'
            );
        }

        // ส่งข้อมูลให้ฐานข้อมูลตรวจสอบและบันทึกเอง
        bookingSubmit.textContent = 'กำลังส่งคำขอ...';

        const bookingCode = generateBookingCode();

        const { data, error } = await supabase.rpc(
            'submit_dorm_booking',
            {
                p_booking_code: bookingCode,
                p_customer_name: customerName,
                p_phone: phone,
                p_gender: gender,
                p_guest_count: guestCount,
                p_room_id: selectedRoom.id,
                p_check_in: checkIn,
                p_check_out: checkOut
            }
        );

        if (error) {
            console.error('Booking RPC error:', error);
            throw error;
        }

        document.getElementById('success-booking-code').textContent =
            data || bookingCode;

        bookingFormContainer.hidden = true;
        bookingSuccess.hidden = false;

        console.log('Booking submitted successfully:', bookingCode);

    } catch (error) {
        console.error('Booking error:', error);

        const errorMessage = error.message || '';

        if (error.code === '42501') {
            bookingError.textContent =
                'ระบบยังไม่ได้รับอนุญาตให้ส่งคำขอจอง กรุณาติดต่อผู้ดูแลระบบ';
        } else if (error.code === '23505') {
            bookingError.textContent =
                'เกิดรหัสจองซ้ำ กรุณากดส่งคำขออีกครั้ง';
        } else if (
            error.code === '23P01' ||
            errorMessage.includes('already booked') ||
            errorMessage.includes('not available')
        ) {
            bookingError.textContent =
                'ขออภัย ห้องนี้ไม่ว่างแล้ว กรุณาค้นหาห้องว่างใหม่';
        } else if (error.code === 'P0001') {
            bookingError.textContent =
                'ไม่สามารถจองห้องนี้ได้ กรุณาตรวจสอบวันเข้าพักและสถานะห้อง';
        } else {
            bookingError.textContent =
                errorMessage || 'ส่งคำขอจองไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
        }

    } finally {
        bookingSubmit.disabled = false;
        bookingSubmit.textContent = 'ส่งคำขอจองห้องพัก';
    }
});


/* =====================================
   MODAL EVENTS
===================================== */

closeBookingButton.addEventListener('click', closeBookingModal);

finishBookingButton.addEventListener('click', () => {
    closeBookingModal();
    searchAvailableRooms();
});

bookingModal.addEventListener('click', event => {
    if (event.target === bookingModal) {
        closeBookingModal();
    }
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !bookingModal.hidden) {
        closeBookingModal();
    }
});


/* =====================================
   START WEBSITE
===================================== */

loadRooms();

console.log('Singkarm Dormitory website loaded successfully.');
