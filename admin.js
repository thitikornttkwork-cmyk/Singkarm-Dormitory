
import { supabase } from './supabase.js';

const loginView = document.getElementById('login-view');
const dashboardView = document.getElementById('dashboard-view');
const loginForm = document.getElementById('login-form');
const loginButton = document.getElementById('login-button');
const loginError = document.getElementById('login-error');
const dashboardMessage = document.getElementById('dashboard-message');
const bookingRows = document.getElementById('booking-rows');

let bookingsCache = [];
let roomsCache = [];

const statusLabels = {
  pending: 'รอตรวจสอบ',
  confirmed: 'ยืนยันแล้ว',
  rejected: 'ปฏิเสธแล้ว',
  cancelled: 'ยกเลิกแล้ว'
};

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function showLogin(message = '') {
  dashboardView.hidden = true;
  loginView.hidden = false;
  loginError.textContent = message;
}

function showDashboard(user) {
  loginView.hidden = true;
  dashboardView.hidden = false;
  document.getElementById('admin-email-label').textContent = user.email || '';
}

async function verifyAdmin() {
  const { data, error } = await supabase.rpc('is_dorm_admin');
  if (error) throw error;
  return data === true;
}

async function handleAuthenticatedUser(user) {
  try {
    const isAdmin = await verifyAdmin();

    if (!isAdmin) {
      await supabase.auth.signOut();
      showLogin('บัญชีนี้ยังไม่มีสิทธิ์ผู้ดูแลระบบ');
      return;
    }

    showDashboard(user);
    await loadBookings();

  } catch (error) {
    console.error('Admin verification error:', error);
    await supabase.auth.signOut();
    showLogin('ตรวจสอบสิทธิ์ไม่สำเร็จ: ' + error.message);
  }
}

// LOGIN
loginForm.addEventListener('submit', async event => {
  event.preventDefault();

  loginButton.disabled = true;
  loginButton.textContent = 'กำลังเข้าสู่ระบบ...';
  loginError.textContent = '';

  const email = document.getElementById('admin-email').value.trim();
  const password = document.getElementById('admin-password').value;

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await handleAuthenticatedUser(data.user);

  } catch (error) {
    console.error('Admin login error:', error);
    loginError.textContent = 'เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบอีเมลและรหัสผ่าน';

  } finally {
    loginButton.disabled = false;
    loginButton.textContent = 'เข้าสู่ระบบ';
  }
});

// LOAD DATA
async function loadBookings() {
  dashboardMessage.textContent = 'กำลังโหลดรายการจอง...';
  dashboardMessage.className = 'message';

  bookingRows.innerHTML =
    '<tr><td colspan="7" class="empty-cell">กำลังโหลดข้อมูล...</td></tr>';

  const [
    { data: bookings, error: bookingError },
    { data: rooms, error: roomError }
  ] = await Promise.all([
    supabase
      .from('bookings')
      .select(`
        id,
        booking_code,
        customer_name,
        phone,
        gender,
        guest_count,
        room_id,
        requested_floor,
        check_in,
        check_out,
        monthly_price,
        status,
        created_at
      `)
      .order('created_at', { ascending: false }),

    supabase
      .from('rooms')
      .select('id, room_number, floor, monthly_price, status')
  ]);

  if (bookingError) throw bookingError;
  if (roomError) throw roomError;

  bookingsCache = bookings || [];
  roomsCache = rooms || [];

  renderBookings();

  dashboardMessage.textContent =
    `โหลดข้อมูล ${bookingsCache.length} รายการแล้ว`;
}

function renderBookings() {
  const items = bookingsCache;

  const roomMap = new Map(
    roomsCache.map(room => [String(room.id), room])
  );

  document.getElementById('stat-total').textContent = items.length;
  document.getElementById('stat-pending').textContent =
    items.filter(item => item.status === 'pending').length;
  document.getElementById('stat-confirmed').textContent =
    items.filter(item => item.status === 'confirmed').length;
  document.getElementById('stat-rejected').textContent =
    items.filter(item => item.status === 'rejected').length;

  if (!items.length) {
    bookingRows.innerHTML =
      '<tr><td colspan="7" class="empty-cell">ยังไม่มีรายการจอง</td></tr>';
    return;
  }

  bookingRows.innerHTML = items.map(item => {
    const status = escapeHTML(item.status);
    const room = roomMap.get(String(item.room_id));

    const roomText = room
      ? `ห้อง ${escapeHTML(room.room_number)}`
      : `ยังไม่กำหนดห้อง (ชั้น ${escapeHTML(item.requested_floor)})`;

    const actions = `
      <div class="action-group">
        <button class="action-button"
          data-action="edit"
          data-id="${escapeHTML(item.id)}">
          แก้ไข
        </button>

        <button class="action-button reject-button"
          data-action="delete"
          data-id="${escapeHTML(item.id)}">
          ลบ
        </button>
      </div>
    `;

    return `
      <tr data-row-id="${escapeHTML(item.id)}">
        <td>
          <span class="booking-code">${escapeHTML(item.booking_code)}</span>
          <span class="subline">
            ${escapeHTML(
              item.created_at
                ? new Date(item.created_at).toLocaleString('th-TH')
                : ''
            )}
          </span>
        </td>

        <td>
          ${escapeHTML(item.customer_name)}
          <span class="subline">
            ${escapeHTML(item.phone)} · ${escapeHTML(item.guest_count)} คน
          </span>
        </td>

        <td>${roomText}</td>
        <td>${escapeHTML(item.check_in)}</td>
        <td>${escapeHTML(item.check_out)}</td>

        <td>
          <span class="status status-${status}">
            ${escapeHTML(statusLabels[item.status] || item.status)}
          </span>
        </td>

        <td>${actions}</td>
      </tr>
    `;
  }).join('');
}

// EDIT FORM
function editBooking(id) {
  const item = bookingsCache.find(
    booking => String(booking.id) === String(id)
  );

  if (!item) return;

  const row = bookingRows.querySelector(
    `tr[data-row-id="${CSS.escape(String(id))}"]`
  );

  if (!row) return;

  const availableRooms = roomsCache.filter(room =>
    room.status === 'available' ||
    String(room.id) === String(item.room_id)
  );

  const roomOptions = [
    '<option value="">ยังไม่กำหนดห้อง</option>',
    ...availableRooms.map(room => `
      <option
        value="${escapeHTML(room.id)}"
        ${String(room.id) === String(item.room_id) ? 'selected' : ''}>
        ห้อง ${escapeHTML(room.room_number)}
        - ชั้น ${escapeHTML(room.floor)}
        - ${Number(room.monthly_price).toLocaleString('th-TH')} บาท/เดือน
      </option>
    `)
  ].join('');

  const statusOptions = Object.entries(statusLabels).map(
    ([value, label]) => `
      <option value="${value}"
        ${item.status === value ? 'selected' : ''}>
        ${label}
      </option>
    `
  ).join('');

  row.innerHTML = `
    <td>
      <strong>${escapeHTML(item.booking_code)}</strong>
      <span class="subline">กำลังแก้ไขข้อมูล</span>
    </td>

    <td>
      <input class="edit-input"
        data-field="customer_name"
        type="text"
        value="${escapeHTML(item.customer_name)}"
        placeholder="ชื่อผู้จอง"
        required>

      <input class="edit-input"
        data-field="phone"
        type="tel"
        value="${escapeHTML(item.phone)}"
        placeholder="เบอร์โทรศัพท์"
        required>

      <span class="subline">${escapeHTML(item.guest_count)} คน</span>
    </td>

    <td>
      <select class="edit-input" data-field="room_id">
        ${roomOptions}
      </select>
    </td>

    <td>
      <input class="edit-input"
        data-field="check_in"
        type="date"
        value="${escapeHTML(item.check_in)}"
        required>
    </td>

    <td>
      <input class="edit-input"
        data-field="check_out"
        type="date"
        value="${escapeHTML(item.check_out)}"
        required>
    </td>

    <td>
      <select class="edit-input" data-field="status">
        ${statusOptions}
      </select>
    </td>

    <td>
      <div class="action-group">
        <button class="action-button approve-button"
          data-action="save"
          data-id="${escapeHTML(item.id)}">
          บันทึก
        </button>

        <button class="action-button reject-button"
          data-action="cancel-edit"
          data-id="${escapeHTML(item.id)}">
          ยกเลิก
        </button>
      </div>
    </td>
  `;

  row.querySelector('[data-field="customer_name"]').focus();
}

// SAVE EDIT
async function saveBooking(id, button) {
  const row = bookingRows.querySelector(
    `tr[data-row-id="${CSS.escape(String(id))}"]`
  );

  if (!row) return;

  const getValue = field =>
    row.querySelector(`[data-field="${field}"]`)?.value.trim() ?? '';

  const customerName = getValue('customer_name');
  const phone = getValue('phone');
  const checkIn = getValue('check_in');
  const checkOut = getValue('check_out');
  const selectedRoomId = getValue('room_id');
  const newStatus = getValue('status');

  const item = bookingsCache.find(
    booking => String(booking.id) === String(id)
  );

  if (!item) return;

  if (!customerName || !phone || !checkIn || !checkOut) {
    alert('กรุณากรอกข้อมูลให้ครบทุกช่อง');
    return;
  }

  if (checkOut <= checkIn) {
    alert('วันเช็กเอาต์ต้องอยู่หลังวันเช็กอิน');
    return;
  }

  if (!Object.hasOwn(statusLabels, newStatus)) {
    alert('สถานะไม่ถูกต้อง');
    return;
  }

  const payload = {
    customer_name: customerName,
    phone,
    check_in: checkIn,
    check_out: checkOut
  };

  if (selectedRoomId) {
    const selectedRoom = roomsCache.find(
      room => String(room.id) === String(selectedRoomId)
    );

    if (!selectedRoom) {
      alert('ไม่พบข้อมูลห้องที่เลือก');
      return;
    }

    if (selectedRoom.status === 'maintenance') {
      alert('ห้องนี้อยู่ระหว่างการซ่อมบำรุง');
      return;
    }

    payload.room_id = selectedRoom.id;
    payload.requested_floor = selectedRoom.floor;
    payload.monthly_price = selectedRoom.monthly_price;
  } else {
    payload.room_id = null;
  }

  button.disabled = true;
  button.textContent = 'กำลังบันทึก...';

  try {
    const { data, error } = await supabase
      .from('bookings')
      .update(payload)
      .eq('id', Number(id))
      .select('id');

    if (error) throw error;

    if (!data?.length) {
      throw new Error('ไม่พบรายการจอง หรือไม่มีสิทธิ์แก้ไข');
    }

    const { error: statusError } = await supabase.rpc(
      'admin_update_booking_status',
      {
        p_booking_id: Number(id),
        p_new_status: newStatus
      }
    );

    if (statusError) throw statusError;

    dashboardMessage.textContent = 'บันทึกข้อมูลและสถานะเรียบร้อยแล้ว';
    dashboardMessage.className = 'message';

    await loadBookings();

  } catch (error) {
    console.error('Save booking error:', error);

    dashboardMessage.textContent =
      'บันทึกไม่สำเร็จ: ' + error.message;

    dashboardMessage.className = 'message error';

    button.disabled = false;
    button.textContent = 'บันทึก';
  }
}

// DELETE BOOKING
async function deleteBooking(id, button) {
  const item = bookingsCache.find(
    booking => String(booking.id) === String(id)
  );

  if (!item) {
    alert('ไม่พบรายการจองนี้');
    return;
  }

  const confirmed = confirm(
    `ต้องการลบรายการจองนี้ใช่หรือไม่?\n\n` +
    `รหัสจอง: ${item.booking_code}\n` +
    `ผู้จอง: ${item.customer_name}\n` +
    `สถานะ: ${statusLabels[item.status] || item.status}\n\n` +
    `การลบนี้ไม่สามารถย้อนกลับได้`
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = 'กำลังลบ...';

  try {
    const { data, error } = await supabase.rpc(
      'admin_delete_booking',
      {
        p_booking_id: Number(id)
      }
    );

    if (error) throw error;

    dashboardMessage.textContent =
      `ลบรายการ ${data} เรียบร้อยแล้ว`;

    dashboardMessage.className = 'message';

    await loadBookings();

  } catch (error) {
    console.error('Delete booking error:', error);

    dashboardMessage.textContent =
      'ลบไม่สำเร็จ: ' + error.message;

    dashboardMessage.className = 'message error';

    button.disabled = false;
    button.textContent = 'ลบ';
  }
}

// BUTTON EVENTS
bookingRows.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');

  if (!button || button.disabled) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === 'edit') {
    editBooking(id);
    return;
  }

  if (action === 'cancel-edit') {
    renderBookings();
    return;
  }

  if (action === 'save') {
    const row = bookingRows.querySelector(
      `tr[data-row-id="${CSS.escape(String(id))}"]`
    );

    const newStatus = row?.querySelector('[data-field="status"]')?.value;

    if (
      newStatus === 'confirmed' &&
      !confirm('ยืนยันเปลี่ยนสถานะเป็นยืนยันแล้วหรือไม่? ระบบจะตรวจสอบห้องและวันที่ซ้ำ')
    ) return;

    await saveBooking(id, button);
    return;
  }

  if (action === 'delete') {
    await deleteBooking(id, button);
  }
});

// REFRESH
document.getElementById('refresh-button').addEventListener(
  'click',
  async () => {
    try {
      await loadBookings();
    } catch (error) {
      console.error(error);
      dashboardMessage.textContent =
        'โหลดข้อมูลไม่สำเร็จ: ' + error.message;
      dashboardMessage.className = 'message error';
    }
  }
);

// LOGOUT
document.getElementById('logout-button').addEventListener(
  'click',
  async () => {
    await supabase.auth.signOut();
    showLogin();
  }
);

supabase.auth.onAuthStateChange((_event, session) => {
  if (!session) showLogin();
});

// INIT
(async function init() {
  const {
    data: { session },
    error
  } = await supabase.auth.getSession();

  if (error) {
    showLogin('ไม่สามารถตรวจสอบสถานะเข้าสู่ระบบได้');
    return;
  }

  if (session?.user) {
    await handleAuthenticatedUser(session.user);
  } else {
    showLogin();
  }
})();
