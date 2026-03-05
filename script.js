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

// Danh sách từ vựng gốc (Luôn hiển thị đầu tiên)
const defaultVocab = [
    { id: 'default_1', hanzi: "你好", pinyin: "nǐ hǎo", mean: "Xin chào" },
    { id: 'default_2', hanzi: "谢谢", pinyin: "xiè xie", mean: "Cảm ơn" },
    { id: 'default_3', hanzi: "对不起", pinyin: "duì bu qǐ", mean: "Xin lỗi" }
];

// 3. LẮNG NGHE DỮ LIỆU TỪ ĐÁM MÂY (Real-time)
db.collection("my_vocabularies").orderBy("timestamp", "desc").onSnapshot((snapshot) => {
    const cloudVocab = [];
    snapshot.forEach((doc) => {
        cloudVocab.push({
            id: doc.id, // Lấy ID sinh tự động của Firebase để làm cơ sở Sửa/Xóa
            ...doc.data()
        });
    });
    
    // Gộp từ mặc định và từ trên mây lại
    globalVocabList = [...defaultVocab, ...cloudVocab];
    renderFlashcards(globalVocabList); // Vẽ ra màn hình
});

// 4. HÀM VẼ GIAO DIỆN THẺ (Có nút Sửa/Xóa)
function renderFlashcards(dataList) {
    const vocabContainer = document.getElementById('vocabContainer');
    vocabContainer.innerHTML = ''; 

    if (dataList.length === 0) {
        vocabContainer.innerHTML = "<p>Không tìm thấy từ vựng nào.</p>";
        return;
    }

    dataList.forEach(word => {
        const card = document.createElement('div');
        card.className = 'flashcard';
        
        // Cài đặt sự kiện lật thẻ
        card.onclick = function(e) {
            // Rất quan trọng: Nếu người dùng bấm vào các Nút (Sửa/Xóa/Nghe) thì KHÔNG lật thẻ
            if(e.target.tagName === 'BUTTON') return; 
            this.classList.toggle('flipped');
        };

        // Giao diện Thẻ: Thêm cụm nút Sửa, Xóa và Nghe lại
        card.innerHTML = `
            <div class="flashcard-inner">
                <div class="flashcard-front">
                    <h3>${word.hanzi}</h3>
                    <p>${word.pinyin}</p>
                    ${!word.id.startsWith('default_') ? `
                    <div class="card-actions">
                        <button class="btn-edit" onclick="editVocab('${word.id}', '${word.hanzi}', '${word.pinyin}', '${word.mean}')">✏️ Sửa</button>
                        <button class="btn-delete" onclick="deleteVocab('${word.id}')">🗑️ Xóa</button>
                    </div>` : ''} </div>
                <div class="flashcard-back">
                    ${word.mean}
                    <br><br>
                    <button class="btn-listen" onclick="speakChinese('${word.hanzi}')">🔊 Nghe Lại</button>
                </div>
            </div>
        `;
        vocabContainer.appendChild(card);
    });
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
function searchVocab() {
    // Lấy chữ người dùng gõ vào ô tìm kiếm và chuyển thành chữ thường
    const keyword = document.getElementById('searchInput').value.toLowerCase();
    
    // Lọc trong danh sách tổng: Có chứa trong Hán Tự, hoặc Pinyin, hoặc Nghĩa thì giữ lại
    const filteredList = globalVocabList.filter(word => 
        word.hanzi.toLowerCase().includes(keyword) ||
        word.pinyin.toLowerCase().includes(keyword) ||
        word.mean.toLowerCase().includes(keyword)
    );
    
    // Vẽ lại màn hình với danh sách đã lọc
    renderFlashcards(filteredList);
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