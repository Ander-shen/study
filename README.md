# 考证刷题 · GitHub Pages 部署包

这个文件夹里的文件必须直接放在 GitHub 仓库根目录，**不要再套一层文件夹**。

正确的仓库结构：

```text
你的仓库/
├─ index.html
├─ styles.css
├─ data.js
├─ core.js
├─ app.js
├─ favicon.svg
└─ .nojekyll
```

## 方法一：网页上传（不用命令行）

1. 打开 https://github.com ，登录或注册。
2. 点右上角 `+` → `New repository`。
3. 仓库名随便填，例如 `exam-web`。
4. 选择 `Public`，点 `Create repository`。
5. 在空仓库页面点 `uploading an existing file`。
6. 把本文件夹里的**所有文件**拖进去，注意不要拖整个文件夹。
   - 如果浏览器不显示 `.nojekyll`，可以在上传页面点 `Create new file`，文件名填 `.nojekyll`，内容留空，然后提交。
7. 点 `Commit changes`。
8. 进入仓库 `Settings` → 左侧 `Pages`。
9. 在 `Build and deployment` 里：
   - Source 选择 `Deploy from a branch`
   - Branch 选择 `main`
   - 目录选择 `/ (root)`
10. 点 `Save`。
11. 等 1～2 分钟，刷新 Pages 页面，会显示网址，例如：

```text
https://你的用户名.github.io/exam-web/
```

打开这个网址即可。

> 如果仓库名是 `你的用户名.github.io`，网址就是 `https://你的用户名.github.io/`。

## 方法二：GitHub Desktop

1. 安装 GitHub Desktop，登录账号。
2. `File` → `New repository`，创建本地仓库。
3. 把本文件夹里的所有文件复制到仓库目录。
4. 填写提交信息，点 `Commit to main`，再点 `Publish repository`。
5. 到 GitHub 网页端进入 `Settings` → `Pages`，按上面的方式选择 `main` / `/ (root)`。

## 方法三：命令行

```bash
cd study-web-pages

git init
git add .
git commit -m "init exam web"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

然后在 GitHub 仓库 `Settings` → `Pages` 里选择：

- Source: `Deploy from a branch`
- Branch: `main`
- Folder: `/ (root)`

## 更新网站

修改文件后重新上传 / 提交到 `main` 分支，GitHub Pages 会自动重新部署。一般等 1～2 分钟，强制刷新浏览器即可。

## 常见问题

### 打开是 404

检查 `index.html` 是否在仓库**根目录**，而不是在 `study-web/` 子文件夹里。

### 页面样式没加载

检查 `styles.css`、`data.js`、`core.js`、`app.js` 是否和 `index.html` 在同一级目录。

### 更新后还是旧页面

GitHub Pages 有缓存，等 1～2 分钟，或用 `Ctrl + F5` 强制刷新。

### 能不能私有仓库

GitHub Pages 对私有仓库的支持取决于你的 GitHub 套餐。免费使用建议选 `Public`。

### 数据保存到哪

浏览器 `localStorage`，每个访问者只看到自己的错题和成绩，不会上传到 GitHub。

### 需要备案吗

使用 `github.io` 域名不需要备案。绑定自己的域名时，按 GitHub Pages 的域名设置操作。
