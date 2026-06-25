// popup.js - 完整的 LocalData Manager 功能

// 当前状态
let currentTab = null;
let currentSite = '';
let currentDataType = 'localStorage';
let allTabs = [];

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initButtons();
  initModals();
  initTableActions(); // 初始化表格操作事件委托
  initConfirmModal(); // 初始化自定义确认弹窗
  getCurrentTab();
});

// 检查 URL 是否支持访问（chrome://、扩展商店等无法注入脚本）
function isUrlAccessible(url) {
  if (!url) return false;
  // chrome:// 内部页面
  if (url.startsWith('chrome://')) return false;
  // edge:// 内部页面
  if (url.startsWith('edge://')) return false;
  // about: 页面
  if (url.startsWith('about:')) return false;
  // Chrome 扩展商店（不允许脚本注入）
  if (url.includes('chrome.google.com/webstore')) return false;
  // Firefox 附加组件商店
  if (url.includes('addons.mozilla.org')) return false;
  return true;
}

// 获取当前标签页
function getCurrentTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, (result) => {
    if (result.length > 0) {
      const tab = result[0];
      // 检查 URL 是否可访问（chrome:// 等内部页面无法访问）
      if (tab.url && isUrlAccessible(tab.url)) {
        currentTab = tab;
        currentSite = new URL(tab.url).hostname;
        document.getElementById('currentSite').textContent = currentSite;
        document.getElementById('tabSelector').value = '';
        loadData(currentDataType);
      } else {
        currentTab = null;
        currentSite = '';
        document.getElementById('currentSite').textContent = '无法访问此页面';
        showToast('当前页面不支持访问 Storage，请切换到普通网页');
        // 清空表格显示
        ['localStorageBody', 'sessionStorageBody', 'cookiesBody'].forEach(id => {
          const tbody = document.getElementById(id);
          if (tbody) tbody.innerHTML = '<tr><td colspan="4">当前页面不支持，请切换标签页</td></tr>';
        });
      }
    }
  });
  loadAllTabs();
}

// 加载所有标签页
function loadAllTabs() {
  chrome.tabs.query({}, (result) => {
    allTabs = result;
    const selector = document.getElementById('tabSelector');
    selector.innerHTML = '<option value="">切换标签页...</option>';
    
    result.forEach(tab => {
      if (tab.url && isUrlAccessible(tab.url)) {
        const option = document.createElement('option');
        option.value = tab.id;
        const hostname = new URL(tab.url).hostname;
        const title = tab.title || '无标题';
        option.textContent = title.substring(0, 30) + (title.length > 30 ? '...' : '') + ' (' + hostname + ')';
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

  // 清空全部按钮
  const clearAllBtn = document.getElementById('clearAllBtn');
  if (clearAllBtn) {
    clearAllBtn.addEventListener('click', () => {
      clearAllData(currentDataType);
    });
  }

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

  // 批量删除
  document.getElementById('batchDeleteBtn').addEventListener('click', () => {
    batchDeleteData(currentDataType);
  });

  // 批量导出
  document.getElementById('batchExportBtn').addEventListener('click', () => {
    batchExportData(currentDataType);
  });

  // 全选功能
  document.getElementById('selectAllLocal').addEventListener('change', (e) => {
    toggleSelectAll('localStorageBody', e.target.checked);
  });

  document.getElementById('selectAllSession').addEventListener('change', (e) => {
    toggleSelectAll('sessionStorageBody', e.target.checked);
  });

  document.getElementById('selectAllCookie').addEventListener('change', (e) => {
    toggleSelectAll('cookiesBody', e.target.checked);
  });

  document.getElementById('searchInput').addEventListener('input', (e) => {
    filterTable(e.target.value);
  });

  // 保存按钮
  document.getElementById('saveBtn').addEventListener('click', () => {
    saveData();
  });

  // 取消按钮
  document.getElementById('cancelBtn').addEventListener('click', () => {
    document.getElementById('editModal').classList.remove('active');
  });

  // 复制按钮
  document.getElementById('copyBtn').addEventListener('click', () => {
    const content = document.getElementById('viewContent').textContent;
    navigator.clipboard.writeText(content).then(() => {
      showToast('已复制到剪贴板');
    }).catch(err => {
      console.error('复制失败:', err);
      showToast('复制失败');
    });
  });

  // 标签页切换
  document.getElementById('tabSelector').addEventListener('change', (e) => {
    const tabId = parseInt(e.target.value);
    if (tabId) {
      const tab = allTabs.find(t => t.id === tabId);
      if (tab && tab.url && isUrlAccessible(tab.url)) {
        currentTab = tab;
        currentSite = new URL(tab.url).hostname;
        document.getElementById('currentSite').textContent = currentSite;
        loadData(currentDataType);
      } else {
        showToast('无法访问此页面');
        e.target.value = '';
      }
    }
  });

}

// 初始化模态框
function initModals() {
  // 关闭按钮（使用 data-target 属性）
  document.querySelectorAll('[data-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.target;
      if (target) {
        const modal = document.getElementById(target);
        if (modal) {
          modal.classList.remove('active');
        }
      }
    });
  });

  // 点击模态框外部关闭
  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('active');
      }
    });
  });
}

// 初始化表格操作事件委托
function initTableActions() {
  // 为三个表格容器添加事件委托
  const tables = ['localStorageBody', 'sessionStorageBody', 'cookiesBody'];
  
  tables.forEach(tbodyId => {
    const tbody = document.getElementById(tbodyId);
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('.action-btn');
        if (!btn) return;
        
        const row = btn.closest('tr');
        if (!row) return;
        
        const key = row.cells[1].textContent;
        const type = tbodyId === 'cookiesBody' ? 'cookies' : 
                     tbodyId === 'localStorageBody' ? 'localStorage' : 'sessionStorage';
        
        if (btn.classList.contains('view')) {
          viewData(type, key);
        } else if (btn.classList.contains('edit')) {
          openEditModal('edit', type, key);
        } else if (btn.classList.contains('delete')) {
          deleteData(type, key);
        }
      });
    }
  });
}

// 初始化自定义确认弹窗
function initConfirmModal() {
  document.getElementById('confirmCancel').addEventListener('click', () => {
    document.getElementById('confirmModal').classList.remove('active');
    if (window.confirmCallback) {
      window.confirmCallback(false);
      window.confirmCallback = null;
    }
  });
  
  document.getElementById('confirmOk').addEventListener('click', () => {
    document.getElementById('confirmModal').classList.remove('active');
    if (window.confirmCallback) {
      window.confirmCallback(true);
      window.confirmCallback = null;
    }
  });
}

// 显示自定义确认弹窗
function showConfirm(message, title = '确认') {
  return new Promise((resolve) => {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmModal').classList.add('active');
    
    window.confirmCallback = (result) => {
      resolve(result);
    };
  });
}

// 加载数据
function loadData(type) {
  // 检查当前标签页是否有效
  if (!currentTab || !currentTab.id || !isUrlAccessible(currentTab.url)) {
    console.warn('当前标签页无效或不可访问，尝试重新获取');
    // 尝试重新获取当前标签页
    chrome.tabs.query({ active: true, currentWindow: true }, (result) => {
      if (result.length > 0) {
        const tab = result[0];
        if (tab.url && isUrlAccessible(tab.url)) {
          currentTab = tab;
          currentSite = new URL(tab.url).hostname;
          document.getElementById('currentSite').textContent = currentSite;
          // 递归调用，但最多一次（通过 getCurrentTab 已经设置了 currentTab）
          if (type === 'cookies') {
            loadCookies();
          } else {
            loadStorage(type);
          }
          return;
        }
      }
      // 仍然无效，显示错误
      const tbodyId = type === 'cookies' ? 'cookiesBody' : type + 'Body';
      document.getElementById('currentSite').textContent = '无法访问此页面';
      document.getElementById(tbodyId).innerHTML = '<tr><td colspan="6">当前页面不支持，请切换标签页</td></tr>';
    });
    return;
  }

  if (type === 'cookies') {
    loadCookies();
  } else {
    loadStorage(type);
  }
}

// 加载 Storage
function loadStorage(type) {
  // 检查当前标签页是否合法
  if (!currentTab || !currentTab.id || !isUrlAccessible(currentTab.url)) {
    console.warn('当前标签页不支持访问 Storage');
    document.getElementById(type + 'Body').innerHTML = '<tr><td colspan="4">当前页面不支持，请切换标签页</td></tr>';
    return;
  }

  console.log('正在加载 Storage:', type, '标签页ID:', currentTab.id);
  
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
    console.log('Storage 加载成功:', results);
    if (results && results[0] && results[0].result) {
      const items = results[0].result;
      renderStorageTable(type, items);
    } else {
      console.warn('Storage 数据为空');
      renderStorageTable(type, {});
    }
  }).catch(err => {
    console.error('加载 Storage 失败:', err);
    document.getElementById(type + 'Body').innerHTML = '<tr><td colspan="4">加载失败: ' + (err.message || '未知错误') + '</td></tr>';
  });
}

// 加载 Cookies
function loadCookies() {
  // 检查当前标签页是否合法
  if (!currentTab || !currentSite || currentSite === '') {
    console.warn('当前标签页不支持访问 Cookies');
    document.getElementById('cookiesBody').innerHTML = '<tr><td colspan="6">当前页面不支持，请切换标签页</td></tr>';
    return;
  }

  console.log('正在加载 Cookies:', currentSite);
  
  chrome.cookies.getAll({ domain: currentSite }, (cookies) => {
    console.log('Cookies 加载成功:', cookies);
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
    const displayValue = value && value.length > 50 ? value.substring(0, 50) + '...' : (value || '');
    const escapedKey = escapeHtml(key);
    const escapedValue = escapeHtml(value || '');
    const escapedDisplay = escapeHtml(displayValue);
    
    return '<tr>' +
      '<td><input type="checkbox"></td>' +
      '<td>' + escapedKey + '</td>' +
      '<td><div title="' + escapedValue + '">' + escapedDisplay + '</div></td>' +
      '<td>' +
        '<button class="action-btn view">查看</button>' +
        '<button class="action-btn edit">编辑</button>' +
        '<button class="action-btn delete">删除</button>' +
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
    const escapedName = escapeHtml(cookie.name);
    const escapedValue = escapeHtml(cookie.value);
    const escapedDomain = escapeHtml(cookie.domain);
    
    return '<tr>' +
      '<td><input type="checkbox"></td>' +
      '<td>' + escapedName + '</td>' +
      '<td><div title="' + escapedValue + '">' + escapedValue.substring(0, 30) + '</div></td>' +
      '<td>' + escapedDomain + '</td>' +
      '<td>' + expires + '</td>' +
      '<td>' +
        '<button class="action-btn view">查看</button>' +
        '<button class="action-btn edit">编辑</button>' +
        '<button class="action-btn delete">删除</button>' +
      '</td>' +
    '</tr>';
  }).join('');
}

// 查看数据
function viewData(type, key) {
  // 检查当前标签页是否合法
  if (!currentTab || !currentTab.id || !isUrlAccessible(currentTab.url)) {
    showToast('当前页面不支持此操作，请切换标签页');
    return;
  }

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
      } catch (e) {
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
  const editType = type || currentDataType;
  if (editType === 'cookies') {
    cookieFields.style.display = 'block';
  } else {
    cookieFields.style.display = 'none';
  }
  
  if (mode === 'add') {
    document.getElementById('editKey').value = '';
    document.getElementById('editValue').value = '';
    document.getElementById('cookieDomain').value = '';
    document.getElementById('cookiePath').value = '/';
    document.getElementById('cookieExpires').value = '';
    document.getElementById('cookieSecure').checked = false;
    document.getElementById('cookieHttpOnly').checked = false;
  } else {
    document.getElementById('editKey').value = key;
    if (editType === 'cookies') {
      chrome.cookies.get({ url: getCookieUrl(), name: key }, (cookie) => {
        if (cookie) {
          document.getElementById('editValue').value = cookie.value;
          document.getElementById('cookieDomain').value = cookie.domain;
        }
      });
    } else {
      chrome.scripting.executeScript({
        target: { tabId: currentTab.id },
        func: (storageType, key) => {
          const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
          return storage.getItem(key);
        },
        args: [editType, key]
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
  const oldKey = document.getElementById('editOldKey').value;
  
  // 如果键名改变了，先删除旧的
  if (oldKey && oldKey !== key) {
    chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: (storageType, oldKey) => {
        const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
        storage.removeItem(oldKey);
      },
      args: [type, oldKey]
    });
  }
  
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
  const domain = document.getElementById('cookieDomain').value.trim() || currentSite;
  const path = document.getElementById('cookiePath').value.trim() || '/';
  const expires = document.getElementById('cookieExpires').value;
  const secure = document.getElementById('cookieSecure').checked;
  const httpOnly = document.getElementById('cookieHttpOnly').checked;
  
  const cookieData = {
    url: getCookieUrl(domain),
    name: name,
    value: value,
    path: path,
    secure: secure,
    httpOnly: httpOnly
  };
  
  if (expires) {
    cookieData.expirationDate = new Date(expires).getTime() / 1000;
  }
  
  chrome.cookies.set(cookieData, () => {
    if (chrome.runtime.lastError) {
      alert('保存失败：' + chrome.runtime.lastError.message);
    } else {
      document.getElementById('editModal').classList.remove('active');
      loadData('cookies');
    }
  });
}

// 删除数据
async function deleteData(type, key) {
  const confirmed = await showConfirm('确定要删除吗？', '删除确认');
  if (confirmed) {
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

// 清空所有数据
async function clearAllData(type) {
  const confirmed = await showConfirm('确定要清空所有数据吗？此操作不可恢复！', '清空确认');
  if (!confirmed) {
    return;
  }
  
  if (type === 'cookies') {
    chrome.cookies.getAll({ domain: currentSite }, (cookies) => {
      cookies.forEach(cookie => {
        chrome.cookies.remove({
          url: getCookieUrl(cookie.domain),
          name: cookie.name
        });
      });
      loadData('cookies');
    });
  } else {
    chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: (storageType) => {
        const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
        storage.clear();
      },
      args: [type]
    }).then(() => {
      loadData(type);
    });
  }
}

// 批量删除数据
async function batchDeleteData(type) {
  const tbody = document.getElementById(type + 'Body');
  const checkboxes = tbody.querySelectorAll('input[type="checkbox"]:checked');
  
  if (checkboxes.length === 0) {
    showToast('请先选择要删除的数据');
    return;
  }
  
  const confirmed = await showConfirm('确定要删除选中的 ' + checkboxes.length + ' 项数据吗？', '批量删除确认');
  if (!confirmed) {
    return;
  }
  
  const keys = [];
  checkboxes.forEach(cb => {
    const row = cb.closest('tr');
    const key = row.cells[1].textContent;
    keys.push(key);
  });
  
  if (type === 'cookies') {
    keys.forEach(key => {
      chrome.cookies.remove({ url: getCookieUrl(), name: key });
    });
    setTimeout(() => loadData('cookies'), 500);
  } else {
    keys.forEach(key => {
      chrome.scripting.executeScript({
        target: { tabId: currentTab.id },
        func: (storageType, key) => {
          const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
          storage.removeItem(key);
        },
        args: [type, key]
      });
    });
    setTimeout(() => loadData(type), 500);
  }
}

// 批量导出数据
function batchExportData(type) {
  const tbody = document.getElementById(type + 'Body');
  const checkboxes = tbody.querySelectorAll('input[type="checkbox"]:checked');
  
  if (checkboxes.length === 0) {
    alert('请先选择要导出的数据');
    return;
  }
  
  const keys = [];
  checkboxes.forEach(cb => {
    const row = cb.closest('tr');
    const key = row.cells[1].textContent;
    keys.push(key);
  });
  
  if (type === 'cookies') {
    chrome.cookies.getAll({ domain: currentSite }, (cookies) => {
      const selectedCookies = cookies.filter(c => keys.includes(c.name));
      const dataStr = JSON.stringify(selectedCookies, null, 2);
      downloadFile(dataStr, 'cookies_selected_' + currentSite + '.json');
    });
  } else {
    chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: (storageType, keys) => {
        const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
        const items = {};
        keys.forEach(key => {
          items[key] = storage.getItem(key);
        });
        return items;
      },
      args: [type, keys]
    }).then(results => {
      const items = results[0]?.result || {};
      const dataStr = JSON.stringify(items, null, 2);
      downloadFile(dataStr, type + '_selected_' + currentSite + '.json');
    });
  }
}

// 导出数据
function exportData(type) {
  if (type === 'cookies') {
    chrome.cookies.getAll({ domain: currentSite }, (cookies) => {
      const dataStr = JSON.stringify(cookies, null, 2);
      downloadFile(dataStr, 'cookies_' + currentSite + '.json');
    });
  } else {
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
      const dataStr = JSON.stringify(items, null, 2);
      downloadFile(dataStr, type + '_' + currentSite + '.json');
    });
  }
}

// 导入数据
function importData(file) {
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      const type = currentDataType;
      
      if (type === 'cookies') {
        Object.values(data).forEach(cookie => {
          chrome.cookies.set({
            url: getCookieUrl(cookie.domain),
            name: cookie.name,
            value: cookie.value,
            path: cookie.path || '/'
          });
        });
      } else {
        Object.entries(data).forEach(([key, value]) => {
          chrome.scripting.executeScript({
            target: { tabId: currentTab.id },
            func: (storageType, key, value) => {
              const storage = storageType === 'localStorage' ? localStorage : sessionStorage;
              storage.setItem(key, value);
            },
            args: [type, key, value]
          });
        });
      }
      
      alert('导入成功');
      loadData(type);
    } catch (err) {
      alert('导入失败：文件格式错误');
    }
  };
  reader.readAsText(file);
}

// 下载文件
function downloadFile(content, filename) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// 过滤表格
function filterTable(keyword) {
  const tbody = document.getElementById(currentDataType + 'Body');
  const rows = tbody.querySelectorAll('tr');
  
  rows.forEach(row => {
    const keyCell = row.cells[1];
    if (keyCell) {
      const keyText = keyCell.textContent.toLowerCase();
      row.style.display = keyText.includes(keyword.toLowerCase()) ? '' : 'none';
    }
  });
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

// 全选/取消全选
function toggleSelectAll(tbodyId, checked) {
  const tbody = document.getElementById(tbodyId);
  const checkboxes = tbody.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(cb => {
    cb.checked = checked;
  });
}

// 反向选择
function invertSelection(tbodyId) {
  const tbody = document.getElementById(tbodyId);
  const checkboxes = tbody.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(cb => {
    cb.checked = !cb.checked;
  });
}

// 显示 Toast 提示
function showToast(message, duration = 2000) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}
