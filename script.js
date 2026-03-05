// --- 1. SỬA TÍNH NĂNG DỊCH THUẬT ---
async function translateText() {
    const input = document.getElementById('inputText').value;
    const resultBox = document.getElementById('translateResult');

    if (!input.trim()) {
        resultBox.innerText = "Vui lòng nhập văn bản cần dịch!";
        return;
    }

    resultBox.innerText = "Đang dịch...";
    try {
        const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(input)}&langpair=vi|zh-CN`);
        const data = await response.json();
        
        // Kiểm tra xem API có trả về thành công không (Code 200 là OK)
        if (data.responseStatus === 200) {
            resultBox.innerText = data.responseData.translatedText;
        } else {
            resultBox.innerText = "Lỗi API dịch: Vượt quá giới hạn miễn phí hôm nay.";
            console.log("Lỗi chi tiết:", data);
        }
    } catch (error) {
        resultBox.innerText = "Lỗi kết nối mạng! Vui lòng thử lại.";
        console.error("Lỗi Fetch API:", error);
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

// --- 3. TÍNH NĂNG FLASHCARD (GIỮ NGUYÊN) ---
const vocabData = [
    { hanzi: "你好", pinyin: "nǐ hǎo", mean: "Xin chào" },
    { hanzi: "谢谢", pinyin: "xiè xie", mean: "Cảm ơn" },
    { hanzi: "对不起", pinyin: "duì bu qǐ", mean: "Xin lỗi" },
    { hanzi: "再见", pinyin: "zài jiàn", mean: "Tạm biệt" },
    { hanzi: "学习", pinyin: "xué xí", mean: "Học tập" }
];

const vocabContainer = document.getElementById('vocabContainer');
vocabData.forEach(word => {
    const card = document.createElement('div');
    card.className = 'flashcard';
    
    card.onclick = function() {
        this.classList.toggle('flipped');
        if (!this.classList.contains('flipped')) {
            speakChinese(word.hanzi);
        }
    };

    card.innerHTML = `
        <div class="flashcard-inner">
            <div class="flashcard-front">
                <h3>${word.hanzi}</h3>
                <p>${word.pinyin}</p>
            </div>
            <div class="flashcard-back">
                ${word.mean}
            </div>
        </div>
    `;
    vocabContainer.appendChild(card);
});