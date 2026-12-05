# 休闲绅士 · Mr.Dario-pet

一个跑在 Windows / macOS 上的 Electron 桌面宠物：一只会自己溜达、会喊「爸爸！」「爷爷！」的休闲绅士。

<img src="src/assets/sprites/person-1/idle_right.png" width="112" alt="休闲绅士立绘" />

## 功能

- **自由溜达**：在自己桌面的工作区内慢慢走动，撞到边缘会掉头；只有落在精灵不透明区域上时才响应鼠标。
- **原地喊人**：`喊爸爸！` / `喊爷爷！` 会在角色**当前站的位置**直接喊三帧，不集合、不排队、不瞬移；喊完自动继续散步。
- **蜈蚣模式**：所有角色连成一条跟着光标爬，可以拖着走。
- **屎追逐彩蛋**：可选模式，队首拉、队尾吃（默认关闭）。
- **托盘控制**：暂停、退出、桌宠大小（75%–300%）、重新散开。

## 快捷键

| 动作 | 默认按键 |
| --- | --- |
| 喊爸爸 | `Ctrl+Alt+B` |
| 喊爷爷 | `Ctrl+Alt+G` |
| 蜈蚣 / 切换追逐模式 | `Ctrl+Alt+C` |
| 暂停 / 继续 | `Ctrl+Alt+P`（备用 `Ctrl+Shift+Alt+P`） |

快捷键、台词、移动速度都写在 `src/config/behaviors.json`，改完重启即可生效。

## 配置要点

- `src/config/pet.config.json`：角色数量/显示名、精灵尺寸、窗口尺寸、是否置顶。
- `src/config/behaviors.json`：
  - `groupShout.stayInPlace`（默认 `true`）——原地喊；改成 `false` 就回到旧的「集合排队跪喊」流程。
  - `groupShout.frameDurationMs`：一帧喊话的时长（默认 1400 ms，共三帧）。
  - `freeRoam` / `motion`：溜达速度与移动加速度上限。
- 想换角色立绘，替换 `src/assets/sprites/person-1/*.png`，并同步 `manifest.json` 的帧表与锚点。

## 本地运行

需要 Node.js 20+。

```powershell
npm install
npm start
```

## 打包

```powershell
npm run build:win   # Windows 免安装目录
npm run build:mac   # Apple Silicon macOS
```

产物在 `dist/`，不会进入仓库；正式分发的 Windows 包挂在 Releases 里。

## 测试

```powershell
npm test
node tools/validate-project.mjs
```

- `tests/shout-inplace.test.mjs` 覆盖原地喊：位置零位移、三帧台词、喊完恢复散步、连按重入、旧集合模式兜底。
- `tests/behavior-engine.test.mjs`、`tests/performance-v2.test.mjs` 等覆盖蜈蚣、追逐彩蛋、性能与安全门禁。

## 许可

[MIT](LICENSE)
