// 简化的 popup.js - 标签页切换功能

// 当前状态
let currentTab = null;
let currentSite = '';
let currentDataType = 'localStorage';
let customDomain = '';
let allTabs = [];

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initButtons();
  initModals();
  getCurrentTab();
});

// 获取当前标签页
function getCurrentTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, (result) => {
    if (result.length > 0) {
      currentTab = result[0];
      currentSite = new URL(currentTab.url).hostname;
      document.getElementById('currentSite').textContent = currentSite;
      loadData(currentDataType);
    }
  });
  loadAllTabs();
}

// 加载所有标签页
function loadAllTabs() {
  chrome.tabs.query({}, (tabs) => {
    allTabs = tabs;
    const selector = document.getElementById('tabSelector');
    selector.innerHTML = '<option value="">切换标签页...</option>';
    
    tabs.forEach(tab => {
      if (tab.url && !tab.url.startsWith('chrome://')) {
        const option = document.createElement('option');
        option.value = tab.id;
        const hostname = new URL(tab.url).hostname;
        option.textContent = tab.title.substring(0, 30) + (tab.title.length > 30 ? '...' : '') + ' (' + hostname + ')';
        selector.appendChild(option);
      }
    });
  });
}

// 初始化标签页切换
function initTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const tabId = btn.dataset.tab;
      currentDataType = tabId;
      
      document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
      });
      document.getElementById(tabId).classList.add('active');
      
      loadData(tabId);
    });
  });
}

// 初始化按钮事件
function initButtons() {
  document.getElementById('refreshBtn').addEventListener('click', () => {
    loadData(currentDataType);
  });

  document.getElementById('addBtn').addEventListener('click', () => {
    openEditModal('add');
  });

  document.getElementById('clearAllBtn').addEventListener('click', () => {
    if (confirm('确定要清空所有数据吗？')) {
      clearAllData(currentDataType);
    }
  });

  document.getElementById('exportBtn').addEventListener('click', () => {
    exportData(currentDataType);
  });

  document.getElementById('importBtn').addEventListener('click', () => {
    document.getElementById('importFile').click();
  });

  document.getElementById('importFile').addEventListener('change', (e) => {
    importData(e.target.files[0]);
    e.target.value = '';
  });

  document.getElementById('searchInput').addEventListener('input', (e) => {
    filterTable(e.target.value);
  });

  // 标签页切换
  document.getElementById('tabSelector').addEventListener('change', (e) => {
    const tabId = e.target.value;
    if (tabId) {
      const tab = allTabs.find(t => t.id == tabId);
      if (tab && tab.url && !tab.url.startsWith('chrome://')) {
        currentTab = tab;
        currentSite = new URL(tab.url).hostname;
        document.getElementById('currentSite').textContent = currentSite + ' (来自标签页)';
        loadData(currentDataType);
      } else {
        alert('无法访问此页面');
        e.target.value = '';
      }
    }
  });

  // 域名切换（Cookie）
  document.getElementById('switchDomainBtn').addEventListener('click', () => {
    const domain = document.getElementById('domainInput').value.trim();
    if (domain) {
      customDomain = domain;
      currentSite = domain;
      document.getElementById('currentSite').textContent = domain + ' (自定义)';
      loadData(currentDataType);
    }
  });

  document.getElementById('resetDomainBtn').addEventListener('click', () => {
    customDomain = '';
    document.getElementById('domainInput').value = '';
    getCurrentTab();
  });
}

// 加载数据
function loadData(type) {
  if (!currentTab) return;
  if (type === 'cookies') {
    loadCookies();
  } else {
    loadStorage(type);
  }
}

// 加载 Storage
function loadStorage(type) {
  chrome.scripting.executeScript({
    target: { tabId: currentTab.id },
    func: (storageType) => {
      const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
      const items = {};
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        items[key] = storage.getItem(key);
      }
      return items;
    },
    args: [type]
  }).then(results => {
    const items = results[0]?.result || {};
    renderStorageTable(type, items);
  });
}

// 加载 Cookies
function loadCookies() {
  const domain = customDomain || currentSite;
  chrome.cookies.getAll({ domain: domain }, (cookies) => {
    renderCookiesTable(cookies);
  });
}

// 渲染 Storage 表格
function renderStorageTable(type, items) {
  const tbody = document.getElementById(type + 'Body');
  const keys = Object.keys(items);
  
  if (keys.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4">暂无数据</td></tr>';
    return;
  }

  tbody.innerHTML = keys.map(key => {
    const value = items[key];
    const displayValue = value.length > 50 ? value.substring(0, 50) + '...' : value;
    return '<tr>' +
      '<td><input type="checkbox"></td>' +
      '<td>' + escapeHtml(key) + '</td>' +
      '<td><div title="' + escapeHtml(value) + '">' + escapeHtml(displayValue) + '</div></td>' +
      '<td>' +
        '<button onclick="viewData(\'' + type + '\', \'' + escapeHtml(key) + '\')">查看</button>' +
        '<button onclick="openEditModal(\'edit\', \'' + type + '\', \'' + escapeHtml(key) + '\')">编辑</button>' +
        '<button onclick="deleteData(\'' + type + '\', \'' + escapeHtml(key) + '\')">删除</button>' +
      '</td>' +
    '</tr>';
  }).join('');
}

// 渲染 Cookies 表格
function renderCookiesTable(cookies) {
  const tbody = document.getElementById('cookiesBody');
  
  if (cookies.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6">暂无数据</td></tr>';
    return;
  }

  tbody.innerHTML = cookies.map(cookie => {
    const expires = cookie.expirationDate ? new Date(cookie.expirationDate * 1000).toLocaleString() : '会话';
    return '<tr>' +
      '<td><input type="checkbox"></td>' +
      '<td>' + escapeHtml(cookie.name) + '</td>' +
      '<td><div title="' + escapeHtml(cookie.value) + '">' + escapeHtml(cookie.value.substring(0, 30)) + '</div></td>' +
      '<td>' + escapeHtml(cookie.domain) + '</td>' +
      '<td>' + expires + '</td>' +
      '<td>' +
        '<button onclick="viewData(\'cookies\', \'' + escapeHtml(cookie.name) + '\')">查看</button>' +
        '<button onclick="openEditModal(\'edit\', \'cookies\', \'' + escapeHtml(cookie.name) + '\')">编辑</button>' +
        '<button onclick="deleteData(\'cookies\', \'' + escapeHtml(cookie.name) + '\')">删除</button>' +
      '</td>' +
    '</tr>';
  }).join('');
}

// 查看数据
function viewData(type, key) {
  if (type === 'cookies') {
    chrome.cookies.get({ url: getCookieUrl(), name: key }, (cookie) => {
      if (cookie) {
        document.getElementById('viewContent').textContent = JSON.stringify(cookie, null, 2);
        document.getElementById('viewModal').classList.add('active');
      }
    });
  } else {
    chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: (storageType, key) => {
        const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
        return storage.getItem(key);
      },
      args: [type, key]
    }).then(results => {
      const value = results[0]?.result || '';
      try {
        const parsed = JSON.parse(value);
        document.getElementById('viewContent').textContent = JSON.stringify(parsed, null, 2);
      } catch {
        document.getElementById('viewContent').textContent = value;
      }
      document.getElementById('viewModal').classList.add('active');
    });
  }
}

// 打开编辑模态框
function openEditModal(mode, type, key) {
  const modal = document.getElementById('editModal');
  document.getElementById('modalTitle').textContent = mode === 'add' ? '添加数据' : '编辑数据';
  document.getElementById('editType').value = type || currentDataType;
  document.getElementById('editOldKey').value = key || '';
  
  const cookieFields = document.getElementById('cookieFields');
  if (type === 'cookies' || currentDataType === 'cookies') {
    cookieFields.style.display = 'block';
  } else {
    cookieFields.style.display = 'none';
  }
  
  if (mode === 'add') {
    document.getElementById('editKey').value = '';
    document.getElementById('editValue').value = '';
  } else {
    document.getElementById('editKey').value = key;
    if (type === 'cookies') {
      chrome.cookies.get({ url: getCookieUrl(), name: key }, (cookie) => {
        if (cookie) {
          document.getElementById('editValue').value = cookie.value;
        }
      });
    } else {
      chrome.scripting.executeScript({
        target: { tabId: currentTab.id },
        func: (storageType, key) => {
          const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
          return storage.getItem(key);
        },
        args: [type, key]
      }).then(results => {
        document.getElementById('editValue').value = results[0]?.result || '';
      });
    }
  }
  
  modal.classList.add('active');
}

// 保存数据
function saveData() {
  const type = document.getElementById('editType').value;
  const key = document.getElementById('editKey').value.trim();
  const value = document.getElementById('editValue').value;
  
  if (!key) {
    alert('请输入键名');
    return;
  }
  
  if (type === 'cookies') {
    saveCookie(key, value);
  } else {
    saveStorage(type, key, value);
  }
}

// 保存 Storage
function saveStorage(type, key, value) {
  chrome.scripting.executeScript({
    target: { tabId: currentTab.id },
    func: (storageType, key, value) => {
      const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
      storage.setItem(key, value);
    },
    args: [type, key, value]
  }).then(() => {
    document.getElementById('editModal').classList.remove('active');
    loadData(type);
  });
}

// 保存 Cookie
function saveCookie(name, value) {
  const domain = document.getElementById('cookieDomain').value.trim();
  chrome.cookies.set({
    url: getCookieUrl(domain),
    name: name,
    value: value,
    path: '/'
  }, () => {
    document.getElementById('editModal').classList.remove('active');
    loadData('cookies');
  });
}

// 删除数据
function deleteData(type, key) {
  if (confirm('确定要删除吗？')) {
    if (type === 'cookies') {
      chrome.cookies.remove({ url: getCookieUrl(), name: key }, () => {
        loadData('cookies');
      });
    } else {
      chrome.scripting.executeScript({
        target: { tabId: currentTab.id },
        func: (storageType, key) => {
          const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
          storage.removeItem(key);
        },
        args: [type, key]
      }).then(() => {
        loadData(type);
      });
    }
  }
}

// 获取 Cookie URL
function getCookieUrl(domain) {
  return 'https://' + (domain || currentSite);
}

// HTML 转义
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
