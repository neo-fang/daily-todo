const { app, BrowserWindow, Notification } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
    // 创建浏览器窗口
    mainWindow = new BrowserWindow({
        width: 500,
        height: 800,
        minWidth: 400,
        minHeight: 600,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            enableRemoteModule: false
        },
        titleBarStyle: 'hiddenInset',
        backgroundColor: '#ffffff'
    });

    // 加载应用的 index.html
    mainWindow.loadFile('index.html');

    // 开发时打开开发者工具（可选）
    // mainWindow.webContents.openDevTools();

    // 当窗口关闭时触发
    mainWindow.on('closed', function () {
        mainWindow = null;
    });
}

// Electron 完成初始化时触发
app.whenReady().then(createWindow);

// 当全部窗口关闭时退出应用
app.on('window-all-closed', function () {
    // 在 macOS 上，除非用户用 Cmd + Q 确定地退出，
    // 否则绝大部分应用及其菜单栏会保持激活
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', function () {
    // 在 macOS 上，当点击 dock 图标并且没有其他窗口打开时，
    // 通常会重新创建一个窗口
    if (mainWindow === null) {
        createWindow();
    }
});

// 确保通知在 macOS 上正常工作
if (process.platform === 'darwin') {
    app.setUserTasks([
        {
            program: process.execPath,
            arguments: '--new-window',
            iconPath: process.execPath,
            iconIndex: 0,
            title: '新建窗口',
            description: '创建一个新的待办窗口'
        }
    ]);
}
