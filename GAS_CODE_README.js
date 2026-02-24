/**
 * GOOGLE APPS SCRIPT CODE
 * 
 * Instructions:
 * 1. Go to script.google.com
 * 2. Create a new project.
 * 3. Paste this code.
 * 4. Replace MOODLE_TOKEN and MOODLE_URL with your actual Moodle details.
 * 5. Deploy as Web App (Execute as: Me, Who has access: Anyone).
 * 6. Copy the Web App URL and set it as GAS_WEB_APP_URL in your .env.
 */

const MOODLE_TOKEN = 'YOUR_MOODLE_WEB_SERVICE_TOKEN';
const MOODLE_URL = 'https://your-moodle-site.com/webservice/rest/server.php';
const SHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({ 
    status: "TemanQ GAS is Active", 
    message: "Sistem siap menerima data. Pastikan MOODLE_TOKEN dan MOODLE_URL sudah diisi dengan benar di dalam script ini.",
    config_check: {
      moodle_url_set: MOODLE_URL !== 'https://your-moodle-site.com/webservice/rest/server.php',
      moodle_token_set: MOODLE_TOKEN !== 'YOUR_MOODLE_WEB_SERVICE_TOKEN'
    }
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  const action = data.action;
  let result = {};

  try {
    if (action === 'registerUser') {
      result = registerUser(data.nis, data.name, data.email, data.chatId);
    } else if (action === 'checkUserRegistration') {
      result = checkUserRegistration(data.chatId);
    } else if (action === 'getMoodleReminders') {
      result = getMoodleReminders(data.email);
    }
    
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function registerUser(nis, name, email, chatId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Sheet 1');
  if (!sheet) {
    sheet = ss.insertSheet('Sheet 1');
    sheet.appendRow(['Timestamp', 'ChatID', 'NIS', 'Nama', 'Email']);
  }
  sheet.appendRow([new Date(), String(chatId), String(nis), String(name), String(email)]);
  return { success: true };
}

function checkUserRegistration(chatId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Sheet 1');
  if (!sheet) return { registered: false };
  
  const data = sheet.getDataRange().getValues();
  const searchId = String(chatId).trim();
  
  // Skip header row
  for (let i = 1; i < data.length; i++) {
    const rowChatId = String(data[i][1]).trim(); // Column B (ChatID) is index 1
    if (rowChatId === searchId) { 
      return { 
        registered: true, 
        user: {
          nis: data[i][2], // Column C
          name: data[i][3], // Column D
          email: data[i][4] // Column E
        } 
      };
    }
  }
  
  return { registered: false };
}

function getMoodleReminders(email) {
  const fetchOptions = {
    'validateHttpsCertificates': false,
    'muteHttpExceptions': true
  };

  try {
    // 1. Cari User berdasarkan Email
    const userUrl = `${MOODLE_URL}?wstoken=${MOODLE_TOKEN}&wsfunction=core_user_get_users_by_field&field=email&values[0]=${email}&moodlewsrestformat=json`;
    const userResponse = UrlFetchApp.fetch(userUrl, fetchOptions);
    const users = JSON.parse(userResponse.getContentText());
    
    if (!users || users.length === 0 || users.errorcode) {
      return { 
        error: 'User tidak ditemukan di Moodle', 
        details: 'Email ' + email + ' tidak terdaftar di Moodle. Pastikan email di Moodle sama dengan yang kamu daftarkan di chat.'
      };
    }
    
    const userId = users[0].id;
    const now = Math.floor(Date.now() / 1000);

    // 2. Ambil Tugas menggunakan Action Events (Paling Akurat untuk Deadline)
    const eventsUrl = `${MOODLE_URL}?wstoken=${MOODLE_TOKEN}&wsfunction=core_calendar_get_action_events_by_timesort&moodlewsrestformat=json`;
    const payload = {
      'wstoken': MOODLE_TOKEN,
      'wsfunction': 'core_calendar_get_action_events_by_timesort',
      'timesortfrom': now - (3600 * 24), // Mulai dari kemarin
      'limitnum': 20
    };

    const eventsResponse = UrlFetchApp.fetch(eventsUrl, {
      ...fetchOptions,
      method: 'post',
      payload: payload
    });
    
    const eventsData = JSON.parse(eventsResponse.getContentText());
    let allEvents = [];

    if (eventsData && eventsData.events && eventsData.events.length > 0) {
      allEvents = eventsData.events;
    } else {
      // 3. Jika masih kosong, coba Upcoming View sebagai cadangan
      const upcomingUrl = `${MOODLE_URL}?wstoken=${MOODLE_TOKEN}&wsfunction=core_calendar_get_calendar_upcoming_view&moodlewsrestformat=json`;
      const upcomingResponse = UrlFetchApp.fetch(upcomingUrl, fetchOptions);
      const upcomingData = JSON.parse(upcomingResponse.getContentText());

      if (upcomingData && upcomingData.events && upcomingData.events.length > 0) {
        allEvents = upcomingData.events;
      }
    }
    
    if (allEvents.length > 0) {
      return {
        events: allEvents.map(e => ({
          name: e.name,
          description: e.description ? e.description.replace(/<[^>]*>?/gm, '') : 'Tidak ada deskripsi.',
          deadline: new Date((e.timesort || e.timestart) * 1000).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' }),
          course: e.course ? e.course.fullname : 'Umum'
        }))
      };
    }

    return { 
      events: [], 
      message: 'Halo! Aku berhasil terhubung ke Moodle-mu, tapi sepertinya saat ini tidak ada tugas atau kegiatan terdekat yang tercatat di kalender untuk akun ' + email + '. 🎉'
    };

  } catch (err) {
    return { error: 'Terjadi kendala saat mengambil data: ' + err.message };
  }
}
