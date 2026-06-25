# LocalData Manager - Chrome 扩展

一个用于管理浏览器 LocalStorage、SessionStorage 和 Cookie 的 Chrome 扩展。

## 功能特性

### 📦 LocalStorage 管理
- 查看所有 LocalStorage 数据
- 添加、编辑、删除数据项
- 搜索过滤
- 导出/导入 JSON 数据
- 清空所有数据

### 📦 SessionStorage 管理
- 查看所有 SessionStorage 数据
- 添加、编辑、删除数据项
- 搜索过滤
- 导出/导入 JSON 数据
- 清空所有数据

### 🍪 Cookie 管理
- 查看所有 Cookie
- 添加、编辑、删除 Cookie
- 设置 Cookie 属性（域名、路径、过期时间、Secure、HttpOnly）
- 导出/导入 Cookie 数据
- 清空所有 Cookie

## 安装方法

1. 打开 Chrome 浏览器，进入 `chrome://extensions/`
2. 开启右上角的「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择本项目文件夹
5. 扩展安装完成

## 使用方法

1. 点击浏览器工具栏中的扩展图标
2. 选择要管理的数据类型（LocalStorage / SessionStorage / Cookie）
3. 使用工具栏按钮进行操作：
   - **添加**：添加新的数据项
   - **刷新**：重新加载数据
   - **清空全部**：清除所有数据
   - **导出**：导出为 JSON 文件
   - **导入**：从 JSON 文件导入数据
4. 点击每行数据的操作按钮：
   - **查看**：查看完整数据（支持 JSON 格式化）
   - **编辑**：修改数据
   - **删除**：删除数据项

## 图标生成

打开 `icons/generate_icons.html` 可以生成扩展所需的图标文件，下载后放入 `icons` 文件夹。

## 注意事项

- 需要访问 `chrome://extensions/` 开启开发者模式
- Cookie 管理需要 `cookies` 权限
- 部分网站可能设置了 CSP 策略，影响 Storage 的访问
- 导入数据时会覆盖同名的数据项

## 技术栈

- Manifest V3
- Chrome Extension API
- Vanilla JavaScript
- CSS3

## 文件结构

```
├── manifest.json          # 扩展配置文件
├── popup.html            # 弹出页面
├── popup.js              # 主要功能脚本
├── styles.css            # 样式文件
├── icons/                # 图标文件夹
│   └── generate_icons.html  # 图标生成工具
└── README.md             # 说明文档
```
