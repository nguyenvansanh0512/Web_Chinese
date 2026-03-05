// --- 1. SỬA TÍNH NĂNG DỊCH THUẬT ---
// 1. Hàm dịch thuật (Đã nâng cấp hỗ trợ 2 chiều)
async function translateText() {
    const input = document.getElementById('inputText').value;
    const resultBox = document.getElementById('translateResult');
    const langPair = document.getElementById('langPair').value; // Lấy chiều dịch từ Select box

    if (!input.trim()) {
        resultBox.innerText = "Vui lòng nhập văn bản cần dịch!";
        return;
    }

    resultBox.innerText = "Đang kéo API dịch dữ liệu... ⏳";
    
    try {
        const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(input)}&langpair=${langPair}`);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const data = await response.json();
        if (data.responseStatus === 200) {
            resultBox.innerText = data.responseData.translatedText;
        } else {
            resultBox.innerText = "Lỗi API: Có thể bạn đã dùng hết lượt miễn phí hôm nay.";
        }
    } catch (error) {
        resultBox.innerText = "Không thể kết nối đến API dịch thuật!";
        console.error("Lỗi chi tiết khi kéo API:", error);
    }
}

// 2. Hàm Copy kết quả vào Clipboard
function copyResult() {
    const textToCopy = document.getElementById('translateResult').innerText;
    
    // Kiểm tra xem có văn bản hợp lệ để copy không
    if(textToCopy && !textToCopy.includes("Đang kéo API") && !textToCopy.includes("Kết quả sẽ hiển thị")) {
        navigator.clipboard.writeText(textToCopy).then(() => {
            alert("✅ Đã copy kết quả thành công!");
        }).catch(err => {
            console.error('Lỗi khi copy:', err);
        });
    } else {
        alert("⚠️ Chưa có kết quả hợp lệ để copy!");
    }
}

// 3. Hàm Nghe kết quả phát âm
function speakResult() {
    const textToSpeak = document.getElementById('translateResult').innerText;
    const langPair = document.getElementById('langPair').value;
    
    if(textToSpeak && !textToSpeak.includes("Đang kéo API") && !textToSpeak.includes("Kết quả sẽ hiển thị")) {
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        
        // Logic thông minh: Đang dịch sang ngôn ngữ nào thì ép trình duyệt đọc giọng ngôn ngữ đó
        if (langPair === "vi|zh-CN") {
            utterance.lang = 'zh-CN'; // Giọng Trung
        } else {
            utterance.lang = 'vi-VN'; // Giọng Việt
        }
        
        utterance.rate = 0.85;
        window.speechSynthesis.speak(utterance);
    } else {
        alert("⚠️ Chưa có kết quả để nghe!");
    }
}

// Hàm đọc tiếng Trung chung
function speakChinese(text) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN'; 
    utterance.rate = 0.85; // Đọc chậm lại chút xíu cho chuẩn
    window.speechSynthesis.speak(utterance);
}

// --- 2. SỬA TÍNH NĂNG BẢNG CHỮ CÁI (PINYIN) ---
// Thêm trường 'soundChar' chứa chữ Hán để ép AI đọc chuẩn âm tiếng Trung
const pinyinData = [
    { display: "b", pinyin: "bo", soundChar: "波" },
    { display: "p", pinyin: "po", soundChar: "坡" },
    { display: "m", pinyin: "mo", soundChar: "摸" },
    { display: "f", pinyin: "fo", soundChar: "佛" },
    { display: "d", pinyin: "de", soundChar: "的" },
    { display: "t", pinyin: "te", soundChar: "特" },
    { display: "n", pinyin: "ne", soundChar: "呢" },
    { display: "l", pinyin: "le", soundChar: "勒" },
    { display: "a", pinyin: "a",  soundChar: "啊" },
    { display: "o", pinyin: "o",  soundChar: "哦" },
];

const pinyinContainer = document.getElementById('pinyinContainer');
// Render dữ liệu
pinyinData.forEach(item => {
    const div = document.createElement('div');
    div.className = 'pinyin-item';
    
    // Khi click, truyền soundChar (chữ Hán) vào để AI phát âm đúng
    div.onclick = () => speakChinese(item.soundChar); 
    
    div.innerHTML = `
        <div class="pinyin-char">${item.display}</div>
        <div class="pinyin-tone">${item.pinyin}</div>
    `;
    pinyinContainer.appendChild(div);
});

// ==========================================================
// --- 3. SỔ TAY TỪ VỰNG (THÊM, SỬA, XÓA, TÌM KIẾM VỚI FIREBASE) ---
// ==========================================================

// 1. DÁN ĐOẠN FIREBASE CONFIG CỦA BẠN VÀO ĐÂY (Nhớ thay thế nhé)
const firebaseConfig = {
  apiKey: "AIzaSyDvdpmEkfZXID9f5V8d28Q8D3ThkUA82Oo",
  authDomain: "hoc-tieng-trung-app.firebaseapp.com",
  projectId: "hoc-tieng-trung-app",
  storageBucket: "hoc-tieng-trung-app.firebasestorage.app",
  messagingSenderId: "828390207228",
  appId: "1:828390207228:web:3eb069a1ec36a51d827179",
  measurementId: "G-EQF0BSVBTW"
};


// Khởi tạo kết nối đến Firebase (Kiểm tra tránh lỗi khởi tạo nhiều lần)
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();

// 2. KHAI BÁO BIẾN TOÀN CỤC
let globalVocabList = []; // Lưu danh sách từ vựng để dùng cho ô Tìm kiếm
let editingId = null;     // Đánh dấu xem người dùng đang Sửa thẻ nào (nếu null là đang Thêm mới)
let currentPage = 1;
const itemsPerPage = 4; // Bạn muốn 4 nhóm ngày hoặc 4 thẻ mỗi trang thì chỉnh ở đây

// Danh sách từ vựng gốc (Luôn hiển thị đầu tiên)


// 3. LẮNG NGHE DỮ LIỆU TỪ ĐÁM MÂY (Real-time)
// 3. LẮNG NGHE DỮ LIỆU TỪ ĐÁM MÂY (Real-time)
// Thêm biến này vào phần khai báo biến toàn cục (đầu file)
let currentFilteredList = []; 

// Cập nhật hàm lắng nghe Firebase
// Cập nhật hàm lắng nghe Firebase
db.collection("my_vocabularies").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    const cloudVocab = [];
    snapshot.forEach((doc) => {
        const data = doc.data();
        let dateStr = data.timestamp ? data.timestamp.toDate().toLocaleDateString('vi-VN') : new Date().toLocaleDateString('vi-VN');
        cloudVocab.push({ id: doc.id, dateGroup: dateStr, ...data });
    });
    
    // THAY ĐỔI TẠI ĐÂY: Chỉ lấy cloudVocab, không lấy defaultVocabWithDate nữa
    globalVocabList = cloudVocab; 
    
    // Cập nhật danh sách đang hiển thị và vẽ lại
    currentFilteredList = globalVocabList;
    renderFlashcards(currentFilteredList);
});

// Cập nhật hàm vẽ Flashcards (Sửa lỗi logic phân trang)
function renderFlashcards(dataList) {
    currentFilteredList = dataList;
    const vocabContainer = document.getElementById('vocabContainer');
    vocabContainer.innerHTML = ''; 

    if (dataList.length === 0) {
        vocabContainer.innerHTML = "<p style='text-align:center; padding:20px;'>Không tìm thấy từ vựng nào.</p>";
        return;
    }

    // 1. NHÓM TẤT CẢ DỮ LIỆU THEO NGÀY
    const groupedData = {};
    dataList.forEach(word => {
        const date = word.dateGroup || "Mặc định";
        if (!groupedData[date]) groupedData[date] = [];
        groupedData[date].push(word);
    });

    // 2. TẠO DANH SÁCH CÁC "TRANG THỰC TẾ" (Mỗi trang tối đa 4 thẻ và phải cùng 1 ngày)
    let finalPages = [];
    const dateKeys = Object.keys(groupedData); // Các ngày đã có

    dateKeys.forEach(date => {
        const wordsInDate = groupedData[date];
        // Chia các từ trong ngày này thành từng nhóm 4 từ
        for (let i = 0; i < wordsInDate.length; i += itemsPerPage) {
            finalPages.push({
                date: date,
                words: wordsInDate.slice(i, i + itemsPerPage)
            });
        }
    });

    // 3. XỬ LÝ CHUYỂN TRANG
    const totalPages = finalPages.length;
    if (currentPage > totalPages) currentPage = totalPages || 1;

    // Lấy dữ liệu của trang hiện tại sau khi đã chia nhỏ
    const currentPageData = finalPages[currentPage - 1];
    const { date, words } = currentPageData;

    // 4. HIỂN THỊ GIAO DIỆN
    const section = document.createElement('div');
    section.className = 'vocab-section';
    section.style.width = "100%";
    
    section.innerHTML = `
        <div style="text-align: center; margin-bottom: 20px;">
            <div class="date-header" style="background:#e53935; color:white; padding:8px 20px; border-radius:25px; display:inline-block; font-weight:bold; font-size: 16px;">
                📅 Ngày: ${date}
            </div>
            <p style="margin-top: 5px; color: #666; font-size: 0.8rem;">(Đang xem thẻ ${((currentPage-1)*itemsPerPage)+1} đến ${Math.min(currentPage*itemsPerPage, dataList.length)} trong tổng số)</p>
        </div>`;
    
    const grid = document.createElement('div');
    grid.className = 'flashcard-container'; 

    words.forEach(word => {
        const card = document.createElement('div');
        card.className = 'flashcard';
        card.onclick = function(e) {
            if(e.target.tagName === 'BUTTON') return; 
            this.classList.toggle('flipped');
        };
        card.innerHTML = `
            <div class="flashcard-inner">
                <div class="flashcard-front">
                    <h3>${word.hanzi}</h3>
                    <p>${word.pinyin}</p>
                    <div class="card-actions">
                        <button class="btn-edit" onclick="editVocab('${word.id}', '${word.hanzi}', '${word.pinyin}', '${word.mean}')">✏️</button>
                        <button class="btn-delete" onclick="deleteVocab('${word.id}')">🗑️</button>
                    </div>
                </div>
                <div class="flashcard-back">
                    <div style="padding: 10px; font-size: 1.1rem;">${word.mean}</div>
                    <button class="btn-listen" onclick="speakChinese('${word.hanzi}')">🔊 Nghe</button>
                </div>
            </div>`;
        grid.appendChild(card);
    });

    section.appendChild(grid);
    vocabContainer.appendChild(section);

    // 5. HIỂN THỊ NÚT CHUYỂN TRANG
    if (totalPages > 1) {
        renderPaginationControls(totalPages);
    }
}

// Cập nhật hàm chuyển trang (Sửa lỗi mất kết quả tìm kiếm)
function changePage(step) {
    currentPage += step;
    renderFlashcards(currentFilteredList);
    
    // Cuộn lên đầu danh sách từ vựng để người dùng biết đã sang trang mới
    const anchor = document.querySelector('.search-group');
    if (anchor) {
        anchor.scrollIntoView({ behavior: 'smooth' });
    }
}

// Cập nhật hàm tìm kiếm (Reset trang về 1)
function searchVocab() {
    currentPage = 1; // Luôn về trang 1 khi tìm kiếm mới
    const keyword = document.getElementById('searchInput').value.toLowerCase();
    const dateValue = document.getElementById('searchDate').value;

    let searchDateStr = "";
    if (dateValue) {
        const d = new Date(dateValue);
        searchDateStr = d.toLocaleDateString('vi-VN'); 
    }

    const filteredList = globalVocabList.filter(word => {
        const matchText = (word.hanzi || "").toLowerCase().includes(keyword) ||
                          (word.pinyin || "").toLowerCase().includes(keyword) ||
                          (word.mean || "").toLowerCase().includes(keyword);
        const matchDate = (searchDateStr === "") || (word.dateGroup === searchDateStr);
        return matchText && matchDate;
    });

    renderFlashcards(filteredList);
}
// Hàm vẽ nút chuyển trang
function renderPaginationControls(totalPages) {
    const vocabContainer = document.getElementById('vocabContainer');
    const nav = document.createElement('div');
    nav.className = 'pagination-nav';
    nav.style.cssText = "display: flex; justify-content: center; gap: 15px; margin-top: 30px; width: 100%; align-items: center; padding-bottom: 40px;";

    nav.innerHTML = `
        <button onclick="changePage(-1)" ${currentPage === 1 ? 'disabled style="background:#ccc"' : 'style="background:#e53935; color:white;"'}>◀ Trước</button>
        <span style="font-size: 14px; font-weight: bold;">Trang ${currentPage} / ${totalPages}</span>
        <button onclick="changePage(1)" ${currentPage === totalPages ? 'disabled style="background:#ccc"' : 'style="background:#e53935; color:white;"'}>Sau ▶</button>
    `;
    vocabContainer.appendChild(nav);
}

// Hàm xử lý chuyển trang
function changePage(step) {
    currentPage += step;
    renderFlashcards(globalVocabList);
    // Cuộn lên đầu danh sách để dễ nhìn
    document.getElementById('vocabContainer').scrollIntoView({ behavior: 'smooth' });
}

// 5. HÀM LƯU TỪ VỰNG (Gộp chung logic Thêm Mới và Cập Nhật)
// 5. HÀM LƯU TỪ VỰNG SIÊU THÔNG MINH (Tự dịch, Tự pinyin, Tự lưu)
// Nhớ thêm chữ 'async' ở đầu hàm nhé!
async function saveVocab() {
    const hanziInput = document.getElementById('newHanzi');
    const pinyinInput = document.getElementById('newPinyin');
    const meanInput = document.getElementById('newMean');

    let hanzi = hanziInput.value.trim();
    let pinyinVal = pinyinInput.value.trim();
    let mean = meanInput.value.trim();

    // Nếu không nhập gì cả mà đòi lưu thì báo lỗi
    if (!hanzi && !mean) {
        alert("⚠️ Vui lòng nhập Chữ Hán hoặc Nghĩa tiếng Việt để tạo thẻ!");
        return;
    }

    const btn = document.getElementById('saveBtn');
    btn.innerText = "Đang xử lý & Lưu... ⏳";
    btn.disabled = true;

    try {
        const { pinyin } = window.pinyinPro; // Lấy công cụ Pinyin

        // BẮT ĐẦU PHÉP THUẬT AUTO-FILL TRƯỚC KHI LƯU
        if (hanzi && !mean) {
            // Chỉ có tiếng Trung -> Tự dịch tiếng Việt & Tự tạo Pinyin
            pinyinVal = pinyinVal || pinyin(hanzi);
            mean = await fetchTranslation(hanzi, 'zh-CN', 'vi');
        } else if (mean && !hanzi) {
            // Chỉ có tiếng Việt -> Tự dịch tiếng Trung & Tự tạo Pinyin
            hanzi = await fetchTranslation(mean, 'vi', 'zh-CN');
            pinyinVal = pinyinVal || pinyin(hanzi);
        } else if (hanzi && mean && !pinyinVal) {
            // Có cả hai nhưng lười gõ Pinyin
            pinyinVal = pinyin(hanzi);
        }

        // Cập nhật lại giá trị lên Form cho đẹp mắt trong lúc chờ Firebase lưu
        hanziInput.value = hanzi;
        pinyinInput.value = pinyinVal;
        meanInput.value = mean;

        // BẮT ĐẦU LƯU LÊN FIREBASE
        if (editingId) {
            // Cập nhật thẻ cũ
            await db.collection("my_vocabularies").doc(editingId).update({
                hanzi: hanzi, 
                pinyin: pinyinVal, 
                mean: mean
            });
            alert("✅ Đã cập nhật thành công!");
            cancelEdit();
        } else {
            // Thêm thẻ mới
            await db.collection("my_vocabularies").add({
                hanzi: hanzi, 
                pinyin: pinyinVal, 
                mean: mean,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            cancelEdit(); // Dọn dẹp form
        }

    } catch (error) {
        console.error("Lỗi:", error);
        alert("❌ Lỗi mạng hoặc hệ thống dịch đang bận, vui lòng thử lại!");
    } finally {
        // Trả lại trạng thái nút bấm
        btn.innerText = editingId ? "💾 Cập nhật thẻ" : "➕ Thêm Thẻ";
        btn.disabled = false;
    }
}

// 6. HÀM CHUẨN BỊ SỬA TỪ VỰNG
function editVocab(id, hanzi, pinyin, mean) {
    // Đẩy dữ liệu của thẻ đang chọn lên Form nhập liệu
    document.getElementById('newHanzi').value = hanzi;
    document.getElementById('newPinyin').value = pinyin;
    document.getElementById('newMean').value = mean;
    
    editingId = id; // Đánh dấu là đang sửa ID này
    
    // Biến nút "Thêm" thành nút "Cập nhật"
    const btn = document.getElementById('saveBtn');
    btn.innerText = "💾 Cập nhật thẻ";
    btn.style.backgroundColor = "#fb8c00"; // Đổi màu cam
    
    // Hiện nút "Hủy"
    document.getElementById('cancelBtn').style.display = "inline-block";

    // Tự động cuộn màn hình lên chỗ Form
    document.querySelector('.add-vocab-form').scrollIntoView({ behavior: 'smooth' });
}

// 7. HÀM HỦY SỬA (Làm sạch Form)
function cancelEdit() {
    document.getElementById('newHanzi').value = '';
    document.getElementById('newPinyin').value = '';
    document.getElementById('newMean').value = '';
    
    editingId = null; // Reset lại trạng thái là Thêm mới
    
    const btn = document.getElementById('saveBtn');
    btn.innerText = "➕ Thêm Thẻ";
    btn.style.backgroundColor = "#4caf50"; // Trả về màu xanh
    btn.disabled = false;
    
    document.getElementById('cancelBtn').style.display = "none"; // Ẩn nút Hủy
}

// 8. HÀM XÓA TỪ VỰNG
function deleteVocab(id) {
    if (confirm("⚠️ Bạn có chắc chắn muốn xóa từ này không? Hành động này không thể hoàn tác!")) {
        // Lên Firebase tìm đúng ID đó và tiêu diệt
        db.collection("my_vocabularies").doc(id).delete().then(() => {
            console.log("Đã xóa thành công!");
        }).catch(error => alert("Lỗi khi xóa: " + error));
    }
}

// 9. HÀM TÌM KIẾM THÔNG MINH
// 9. HÀM TÌM KIẾM THÔNG MINH (Kết hợp Text và Ngày)
function searchVocab() {
    // Lấy giá trị từ 2 ô nhập liệu
    const keyword = document.getElementById('searchInput').value.toLowerCase();
    const dateValue = document.getElementById('searchDate').value; // Định dạng mặc định của lịch là YYYY-MM-DD

    // Ép kiểu ngày trên lịch về cùng chuẩn 'vi-VN' (DD/MM/YYYY) giống dữ liệu Firebase
    let searchDateStr = "";
    if (dateValue) {
        const d = new Date(dateValue);
        searchDateStr = d.toLocaleDateString('vi-VN'); 
    }

    // Tiến hành lọc dữ liệu
    const filteredList = globalVocabList.filter(word => {
        // 1. Kiểm tra xem có khớp chữ không
        const matchText = word.hanzi.toLowerCase().includes(keyword) ||
                          word.pinyin.toLowerCase().includes(keyword) ||
                          word.mean.toLowerCase().includes(keyword);
        
        // 2. Kiểm tra xem có khớp ngày không (Nếu không chọn ngày thì auto pass)
        const matchDate = (searchDateStr === "") || (word.dateGroup === searchDateStr);

        // Phải thỏa mãn CẢ 2 điều kiện thì mới hiển thị
        return matchText && matchDate;
    });

    // Vẽ lại màn hình với danh sách đã lọc
    renderFlashcards(filteredList);
}

// 10. HÀM HỦY LỌC (Reset lại bộ tìm kiếm)
function clearSearch() {
    document.getElementById('searchInput').value = '';
    document.getElementById('searchDate').value = '';
    renderFlashcards(globalVocabList); // Trả lại toàn bộ thẻ ban đầu
}

async function fetchTranslation(text, fromLang, toLang) {
    try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${fromLang}&tl=${toLang}&dt=t&q=${encodeURIComponent(text)}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error("Bị Google chặn tạm thời do gọi API quá nhanh.");
        }
        
        const data = await response.json();
        return data[0][0][0]; 
    } catch (error) {
        console.warn("⚠️ Bỏ qua dịch tự động:", error.message);
        return ""; // Trả về chuỗi rỗng để không làm sập tiến trình lưu thẻ
    }
}

// Hàm xử lý "Phép thuật"
async function magicAutoFill() {
    const hanziInput = document.getElementById('newHanzi');
    const pinyinInput = document.getElementById('newPinyin');
    const meanInput = document.getElementById('newMean');
    
    const hanzi = hanziInput.value.trim();
    const mean = meanInput.value.trim();
    
    // Nếu chưa nhập gì mà đã bấm
    if (!hanzi && !mean) {
        alert("⚠️ Vui lòng nhập Chữ Hán hoặc Nghĩa tiếng Việt trước khi bấm tự điền!");
        return;
    }

    // Đổi trạng thái nút bấm để người dùng biết máy đang xử lý
    const btn = document.getElementById('magicBtn');
    const originalText = btn.innerText;
    btn.innerText = "✨ Đang dùng phép thuật... ⏳";
    btn.disabled = true;

    try {
        const { pinyin } = window.pinyinPro; // Lấy công cụ Pinyin từ thư viện đã nhúng ở HTML

        if (hanzi && !mean) {
            // TRƯỜNG HỢP 1: Bạn nhập Tiếng Trung -> Web tự điền Pinyin và Tiếng Việt
            pinyinInput.value = pinyin(hanzi); 
            meanInput.value = await fetchTranslation(hanzi, 'zh-CN', 'vi');
            
        } else if (mean && !hanzi) {
            // TRƯỜNG HỢP 2: Bạn nhập Tiếng Việt -> Web tự điền Tiếng Trung và Pinyin
            const translatedHanzi = await fetchTranslation(mean, 'vi', 'zh-CN');
            hanziInput.value = translatedHanzi;
            pinyinInput.value = pinyin(translatedHanzi); 
            
        } else if (hanzi && mean && !pinyinInput.value) {
            // TRƯỜNG HỢP 3: Có Trung, có Việt nhưng lười gõ Pinyin
            pinyinInput.value = pinyin(hanzi);
        }

    } catch (error) {
        console.error("Lỗi API:", error);
        alert("❌ Lỗi mạng hoặc hệ thống dịch đang bận, vui lòng thử lại!");
    } finally {
        // Xong việc thì trả lại nút bấm màu tím như cũ
        btn.innerText = originalText;
        btn.disabled = false;
    }
}
// Bắt sự kiện nhấn phím Enter trong ô nhập liệu
document.getElementById('inputText').addEventListener('keypress', function (e) {
    if (e.key === 'Enter') {
        translateText(); // Gọi hàm dịch khi nhấn Enter
    }
});

const vocabInputs = ['newHanzi', 'newPinyin', 'newMean'];
vocabInputs.forEach(id => {
    document.getElementById(id).addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            saveVocab(); // Gọi hàm Lưu thẻ khi nhấn Enter ở bất kỳ ô nào
        }
    });
});