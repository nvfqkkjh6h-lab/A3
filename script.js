// Global State
let appData = {
  questions: [],
  folders: ['重要問', '直前チェック'],
  examDate: '',
  logs: []
};

let currentImages = [];
let subjectChartInstance = null;
let timeChartInstance = null;

// On Load
window.onload = function() {
  loadData();
  renderFolders();
  updateSubjectFilterOptions();
  renderQuestions();
  updateCountdown();
  initAnalytics();
};

function saveData() {
  localStorage.setItem('sheet_app_apple_data', JSON.stringify(appData));
}

function loadData() {
  const saved = localStorage.getItem('sheet_app_apple_data');
  if (saved) {
    appData = JSON.parse(saved);
  }
}

// Navigation / Mode Switcher
function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

  document.getElementById(`tab-${tabName}`).classList.add('active');
  
  const activeBtn = Array.from(document.querySelectorAll('.nav-item')).find(btn => 
    btn.getAttribute('onclick').includes(tabName)
  );
  if (activeBtn) activeBtn.classList.add('active');

  if (tabName === 'analytics') {
    renderAnalytics();
  }
  if (tabName === 'review') {
    filterReviewList('all');
  }
}

// Compact Image Upload & Preview Handling
function handleImageUpload(e) {
  const files = e.target.files;
  if (!files) return;

  Array.from(files).forEach(file => {
    const reader = new FileReader();
    reader.onload = (event) => {
      currentImages.push(event.target.result);
      renderImagePreviews();
    };
    reader.readAsDataURL(file);
  });
}

function renderImagePreviews() {
  const container = document.getElementById('image-preview');
  container.innerHTML = currentImages.map((src, idx) => `
    <div class="compact-thumb-container">
      <img src="${src}" class="compact-thumb" alt="thumb">
      <button type="button" class="remove-thumb-btn" onclick="removeImage(${idx})">&times;</button>
    </div>
  `).join('');
}

function removeImage(index) {
  currentImages.splice(index, 1);
  renderImagePreviews();
}

// Lightweight, High-Speed OCR Simulation (Fast Response)
function runFastOCR() {
  if (currentImages.length === 0) {
    alert('まず画像をアップロードまたは撮影してください');
    return;
  }

  const btn = document.getElementById('ocr-btn');
  const status = document.getElementById('ocr-status');

  btn.disabled = true;
  status.innerText = '⚡ 高速OCR処理中...';

  setTimeout(() => {
    const sampleTexts = [
      "【問題】民法第94条2項の「第三者」の定義および善意・無過失の要件について説明しなさい。",
      "【問題】心不全の急性増悪時における初期対応と第一選択薬について述べよ。",
      "【問題】次の英文を和訳しなさい：The rapid development of artificial intelligence presents both opportunities and challenges."
    ];
    const detected = sampleTexts[Math.floor(Math.random() * sampleTexts.length)];
    document.getElementById('q-ocr-text').value = detected;
    
    status.innerText = '✅ 文字認識が完了しました';
    btn.disabled = false;
  }, 400); // 0.4 sec lightweight simulation
}

// Form Saving
function handleSaveQuestion(e) {
  e.preventDefault();

  const id = document.getElementById('edit-id').value || Date.now().toString();
  const selectedFolders = Array.from(document.getElementById('q-folders').selectedOptions).map(o => o.value);
  const tags = document.getElementById('q-tags').value.split(',').map(t => t.trim()).filter(t => t);

  const existing = appData.questions.find(q => q.id === id);

  const questionObj = {
    id: id,
    title: document.getElementById('q-title').value,
    images: currentImages,
    ocrText: document.getElementById('q-ocr-text').value,
    memo: document.getElementById('q-memo').value,
    subject: document.getElementById('q-subject').value.trim() || '未分類',
    field: document.getElementById('q-field').value || '',
    disease: '',
    tags: tags,
    label: document.getElementById('q-label').value,
    folders: selectedFolders,
    reviewsCount: existing ? existing.reviewsCount : 0,
    correctCount: existing ? existing.correctCount : 0,
    incorrectCount: existing ? existing.incorrectCount : 0,
    lastSolvedDate: existing ? existing.lastSolvedDate : null,
    nextReviewDate: existing ? existing.nextReviewDate : new Date().toISOString().split('T')[0],
    bedtimeList: existing ? existing.bedtimeList : false,
    examList: existing ? existing.examList : false,
    lastViewed: new Date().toISOString()
  };

  if (existing) {
    const idx = appData.questions.findIndex(q => q.id === id);
    appData.questions[idx] = questionObj;
  } else {
    appData.questions.push(questionObj);
  }

  saveData();
  updateSubjectFilterOptions();
  alert('問題を保存しました');
  resetForm();
  switchTab('home');
  renderQuestions();
}

function resetForm() {
  document.getElementById('question-form').reset();
  document.getElementById('edit-id').value = '';
  document.getElementById('ocr-status').innerText = '';
  currentImages = [];
  renderImagePreviews();
}

// Render Filtering
function updateSubjectFilterOptions() {
  const select = document.getElementById('filter-subject');
  if (!select) return;

  const currentVal = select.value;
  const subjects = [...new Set(appData.questions.map(q => q.subject).filter(Boolean))];

  select.innerHTML = `<option value="">すべての科目</option>` + 
    subjects.map(s => `<option value="${s}">${s}</option>`).join('');
  
  select.value = currentVal;
}

function renderQuestions(listToRender = appData.questions) {
  const container = document.getElementById('questions-list');
  const search = document.getElementById('search-input')?.value.toLowerCase() || '';
  const subject = document.getElementById('filter-subject')?.value || '';
  const folder = document.getElementById('filter-folder')?.value || '';
  const label = document.getElementById('filter-label')?.value || '';

  const filtered = listToRender.filter(q => {
    const matchesSearch = q.title.toLowerCase().includes(search) || 
                          q.ocrText.toLowerCase().includes(search) || 
                          q.memo.toLowerCase().includes(search);
                          
    const matchesSubject = !subject || q.subject === subject;
    const matchesFolder = !folder || q.folders.includes(folder);
    const matchesLabel = !label || q.label === label;

    return matchesSearch && matchesSubject && matchesFolder && matchesLabel;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: #86868b; padding: 2rem;">表示する問題がありません。</p>`;
    return;
  }

  container.innerHTML = filtered.map(q => `
    <div class="apple-card card-item">
      <div>
        <div class="card-header-row">
          <span class="card-title">${q.title}</span>
          ${q.label ? `<span class="badge ${q.label}">${q.label}</span>` : ''}
        </div>
        <p class="card-sub">科目: ${q.subject} ${q.field ? `/ ${q.field}` : ''}</p>
        <p class="card-text-preview">${q.ocrText ? q.ocrText.substring(0, 50) + '...' : '画像問題'}</p>
        <div class="tags-row">
          ${q.folders.map(f => `<span class="tag-item">📁 ${f}</span>`).join('')}
          ${q.tags.map(t => `<span class="tag-item">#${t}</span>`).join('')}
        </div>
      </div>
      <div>
        <div class="divider" style="margin: 0.8rem 0;"></div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <small style="color:#86868b;">復習日: ${q.nextReviewDate || '本日'}</small>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-primary" style="flex:1" onclick="openReviewModal('${q.id}')">解く</button>
          <button class="btn btn-secondary" onclick="editQuestion('${q.id}')">編集</button>
          <button class="btn btn-danger" onclick="deleteQuestion('${q.id}')">削除</button>
        </div>
      </div>
    </div>
  `).join('');
}

function editQuestion(id) {
  const q = appData.questions.find(item => item.id === id);
  if (!q) return;

  switchTab('add');
  document.getElementById('edit-id').value = q.id;
  document.getElementById('q-title').value = q.title;
  document.getElementById('q-ocr-text').value = q.ocrText;
  document.getElementById('q-memo').value = q.memo;
  document.getElementById('q-subject').value = q.subject;
  document.getElementById('q-field').value = q.field;
  document.getElementById('q-tags').value = q.tags.join(', ');
  document.getElementById('q-label').value = q.label;
  
  const folderSelect = document.getElementById('q-folders');
  Array.from(folderSelect.options).forEach(opt => {
    opt.selected = q.folders.includes(opt.value);
  });

  currentImages = q.images || [];
  renderImagePreviews();
}

function deleteQuestion(id) {
  if (confirm('本当に削除しますか？')) {
    appData.questions = appData.questions.filter(q => q.id !== id);
    saveData();
    updateSubjectFilterOptions();
    renderQuestions();
  }
}

// Review Segment Filter
function filterReviewList(type, btnEl) {
  if (btnEl) {
    document.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }

  const today = new Date().toISOString().split('T')[0];
  let list = appData.questions;

  if (type === 'due') {
    list = list.filter(q => q.nextReviewDate && q.nextReviewDate <= today);
  } else if (type === 'incorrect') {
    list = list.filter(q => q.incorrectCount > 0);
  } else if (type === 'bedtime') {
    list = list.filter(q => q.bedtimeList);
  } else if (type === 'exam') {
    list = list.filter(q => q.examList);
  } else if (type === 'unseen') {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    list = list.filter(q => !q.lastViewed || q.lastViewed < sevenDaysAgo);
  }

  const container = document.getElementById('review-list');
  container.innerHTML = '';
  renderQuestions(list);
}

// Review & Modal Logic
function openReviewModal(id) {
  const q = appData.questions.find(item => item.id === id);
  if (!q) return;

  q.lastViewed = new Date().toISOString();
  saveData();

  const modal = document.getElementById('modal-review');
  document.getElementById('modal-q-title').innerText = q.title;

  const body = document.getElementById('modal-review-body');
  body.innerHTML = `
    <p style="color:#86868b; margin-bottom:10px;">科目: ${q.subject} ${q.field ? `/ ${q.field}` : ''}</p>
    
    <div style="margin: 10px 0; display:flex; gap:8px; flex-wrap:wrap;">
      ${q.images.map(img => `<img src="${img}" style="max-width:100%; height:auto; border-radius:12px; max-height:220px;">`).join('')}
    </div>

    <div style="background:rgba(0,0,0,0.03); padding:1rem; border-radius:12px; margin-bottom:1rem;">
      <p style="white-space: pre-wrap;">${q.ocrText || '（テキストはありません）'}</p>
    </div>

    <button class="btn btn-secondary" style="width:100%; margin-bottom:1rem;" onclick="document.getElementById('modal-memo').style.display='block'">解答・メモを表示</button>

    <div id="modal-memo" style="display:none; background:rgba(52, 199, 89, 0.1); padding:1rem; border-radius:12px; margin-bottom:1rem;">
      <h4 style="color:#248a3d; margin-bottom:5px;">解答・メモ</h4>
      <p style="white-space: pre-wrap;">${q.memo || 'メモはありません'}</p>
    </div>

    <div class="divider"></div>

    <div class="form-group">
      <label>学習時間（分）</label>
      <input type="number" id="time-spent" class="apple-input" value="2" min="1">
    </div>

    <div style="display:flex; gap:10px; margin-bottom:1rem;">
      <button class="btn btn-success" style="flex:1;" onclick="recordResult('${q.id}', true)">正解 ⭕</button>
      <button class="btn btn-danger" style="flex:1;" onclick="recordResult('${q.id}', false)">不正解 ❌</button>
    </div>

    <div style="display:flex; gap:15px;">
      <label><input type="checkbox" ${q.bedtimeList ? 'checked' : ''} onchange="toggleList('${q.id}', 'bedtimeList', this.checked)"> 寝る前リストに追加</label>
      <label><input type="checkbox" ${q.examList ? 'checked' : ''} onchange="toggleList('${q.id}', 'examList', this.checked)"> 試験直前リストに追加</label>
    </div>
  `;

  modal.style.display = 'flex';
}

function closeReviewModal() {
  document.getElementById('modal-review').style.display = 'none';
}

function recordResult(qId, isCorrect) {
  const q = appData.questions.find(item => item.id === qId);
  if (!q) return;

  const timeSpent = parseInt(document.getElementById('time-spent').value) || 2;
  const today = new Date();
  q.reviewsCount += 1;
  q.lastSolvedDate = today.toISOString().split('T')[0];

  if (isCorrect) {
    q.correctCount += 1;
  } else {
    q.incorrectCount += 1;
  }

  let daysToAdd = isCorrect ? (q.reviewsCount === 1 ? 1 : q.reviewsCount === 2 ? 3 : 7) : 1;
  const nextDate = new Date();
  nextDate.setDate(today.getDate() + daysToAdd);
  q.nextReviewDate = nextDate.toISOString().split('T')[0];

  appData.logs.push({
    date: today.toISOString().split('T')[0],
    minutes: timeSpent,
    subject: q.subject
  });

  saveData();
  closeReviewModal();
  renderQuestions();
  alert(`記録完了！次回の復習日: ${q.nextReviewDate}`);
}

function toggleList(id, listType, isChecked) {
  const q = appData.questions.find(item => item.id === id);
  if (q) {
    q[listType] = isChecked;
    saveData();
  }
}

// Folders & Exam Modal
function openExamModal() {
  document.getElementById('modal-exam').style.display = 'flex';
}

function closeExamModal() {
  document.getElementById('modal-exam').style.display = 'none';
}

function renderFolders() {
  const select = document.getElementById('q-folders');
  const filterSelect = document.getElementById('filter-folder');
  const list = document.getElementById('folder-list');

  if (select) {
    select.innerHTML = appData.folders.map(f => `<option value="${f}">${f}</option>`).join('');
  }
  if (filterSelect) {
    filterSelect.innerHTML = `<option value="">すべてのフォルダ</option>` + appData.folders.map(f => `<option value="${f}">${f}</option>`).join('');
  }
  if (list) {
    list.innerHTML = appData.folders.map(f => `<li>${f}</li>`).join('');
  }
}

function addFolder() {
  const name = document.getElementById('new-folder-name').value.trim();
  if (name && !appData.folders.includes(name)) {
    appData.folders.push(name);
    saveData();
    renderFolders();
    document.getElementById('new-folder-name').value = '';
  }
}

function setExamDate(dateStr) {
  appData.examDate = dateStr;
  saveData();
  updateCountdown();
}

function updateCountdown() {
  if (!appData.examDate) return;
  const exam = new Date(appData.examDate);
  const today = new Date();
  const diffTime = exam - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  const el = document.getElementById('days-left');
  if (el) el.innerText = diffDays > 0 ? diffDays : 0;
}

// Analytics Setup
function initAnalytics() {
  const ctx1 = document.getElementById('subjectChart').getContext('2d');
  const ctx2 = document.getElementById('timeChart').getContext('2d');

  subjectChartInstance = new Chart(ctx1, {
    type: 'bar',
    data: { labels: [], datasets: [{ label: '正答率 (%)', data: [], backgroundColor: '#0071e3', borderRadius: 8 }] },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } } }
  });

  timeChartInstance = new Chart(ctx2, {
    type: 'line',
    data: { labels: [], datasets: [{ label: '学習時間 (分)', data: [], borderColor: '#34c759', backgroundColor: 'rgba(52,199,89,0.1)', fill: true, tension: 0.3 }] },
    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
  });
}

function renderAnalytics() {
  const subjects = [...new Set(appData.questions.map(q => q.subject).filter(Boolean))];
  const accuracyData = [];
  let lowestAccuracy = 101;
  let weakSubject = '';

  subjects.forEach(sub => {
    const qList = appData.questions.filter(q => q.subject === sub);
    const totalCorrect = qList.reduce((acc, q) => acc + q.correctCount, 0);
    const totalReviews = qList.reduce((acc, q) => acc + q.reviewsCount, 0);
    const rate = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : 0;
    accuracyData.push(rate);

    if (totalReviews > 0 && rate < lowestAccuracy) {
      lowestAccuracy = rate;
      weakSubject = sub;
    }
  });

  const alertBox = document.getElementById('weakness-alert');
  if (weakSubject) {
    alertBox.style.display = 'block';
    alertBox.innerHTML = `⚠️ 苦手科目の自動抽出: 「${weakSubject}」の正答率が最も低くなっています (${lowestAccuracy}%)。`;
  } else {
    alertBox.style.display = 'none';
  }

  if (subjectChartInstance) {
    subjectChartInstance.data.labels = subjects;
    subjectChartInstance.data.datasets[0].data = accuracyData;
    subjectChartInstance.update();
  }

  const timeLogs = {};
  appData.logs.forEach(log => {
    timeLogs[log.date] = (timeLogs[log.date] || 0) + log.minutes;
  });

  if (timeChartInstance) {
    timeChartInstance.data.labels = Object.keys(timeLogs);
    timeChartInstance.data.datasets[0].data = Object.values(timeLogs);
    timeChartInstance.update();
  }
}
