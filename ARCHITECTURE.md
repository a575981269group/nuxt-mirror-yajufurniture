# yajufurniture — 前后端架构说明

本站是 `https://www.yajufurniture.com/` 的 1:1 静态镜像 + 一套独立的 WordPress 商品后台。**代码与模板在本仓库；图片等可热替换的资产留在服务器**，不入库。

## 一、整体拓扑

```
浏览器
  │
  ├─ /yajufurniture/…            静态前端壳（本仓库，nginx root=/var/www/sites/yajufurniture）
  │     ├─ index.html / products/… 列表与内容页
  │     ├─ product.html?slug=…     统一详情页模板
  │     └─ assets/wp-runtime.js    运行时：从 REST 拉数据、渲染列表/详情
  │
  └─ /wp-yajufurniture/          WordPress 后台（/var/www/wp-yajufurniture，DB: wp_yajufurniture）
        └─ /wp-json/mirror/v1   自定义 REST 命名空间
              ├─ GET  /products            商品列表（分页、支持 category/brand/search）
              ├─ GET  /products/<slug>     单个商品（含图库、正文、参数）
              ├─ GET  /brands              品牌聚合
              └─ POST /rebuild             从 WP 重新导出静态清单
```

前端不预渲染商品数据，**所有商品信息都由后端 REST 提供**；因此后台改一个商品、改一段正文、换一张图，刷新页面即生效，不需要重新部署前端。

## 二、前端（本仓库）

- 纯静态：手写 HTML/CSS/JS，无构建步骤，任意 web server 挂在 `/yajufurniture/` 前缀即可跑。
- `assets/wp-runtime.js?v=5` 是唯一的运行时入口：
  - 列表页（`products/`、`product/`、`products.html`、`collections/all/`）挂载后按容器宽度计算列数，向 `/wp-yajufurniture/wp-json/mirror/v1/products` 分页取数并渲染卡片。
  - 详情页统一走 `product.html?slug=<slug>`。
  - **slug 解析**：优先 `?slug=`，缺失时用 `slugFromPath()` 从 `location.pathname` 反推（因为 nginx 的 `rewrite` 是服务端内部跳转，地址栏仍是 `/products/<slug>/`，JS 读不到 query）。
  - 修改 `wp-runtime.js` 或 `product.html` 后**必须把引用处的 `?v=` 版本号 +1**，否则浏览器/CDN 缓存会继续跑旧代码（本轮 header 错乱的根因之一）。
- 静态页里的图片引用为站点绝对路径 `yajufurniture/assets/products/<xx>/<hash>.<ext>`，与后台 `_m_gallery` 返回的路径规则一致。

## 三、后端（WordPress）

- 站点根 `/var/www/wp-yajufurniture`，数据库 `wp_yajufurniture`，后台 `/wp-yajufurniture/wp-admin/`。
- 商品是自定义文章类型 `product`（`post_name` 即 slug，`post_title` 即商品名，`post_content` 即正文 HTML）。
- 关键 meta：
  - `_m_gallery`：JSON 数组，图库（主图 + 细节图），前端详情页左栏直接消费。
  - `_m_price` / `_m_moq` / `_m_specs`：价格、起订量、参数表。
  - `_m_source_url`：原始页面地址，便于回溯校对。
- 命名空间 `mirror/v1` 在主题/插件里注册，输出做了统一的字段裁剪与图片路径归一化。

## 四、资产策略（重要）

| 内容 | 放哪 | 是否进 git |
| --- | --- | --- |
| HTML / CSS / JS / 模板 / 数据 JSON | 本仓库 | ✅ |
| 商品图片（`assets/products/**`） | 服务器 `/var/www/sites/yajufurniture/assets/products/` | ❌（见 `.gitignore`） |
| 上传原件（`upload/`、`cdn/`） | 服务器 | ❌ |
| WP 数据库、`wp-content/uploads` | 服务器 | ❌ |

图片按 `assets/products/<md5(host+path) 前 2 位>/<md5 前 20 位>.<ext>` 落地，同一张图全站共用一份，换图只需覆盖同名文件，不用改 HTML。因此**克隆本仓库得到的是可直接部署的代码，不含 1 GB 级图片**；上线时把服务器上的 `assets/products` 一并同步即可。

## 五、部署

```bash
# 前端
rsync -a --exclude assets/products ./ user@host:/var/www/sites/yajufurniture/
# 后端（首次）
wp core install --url=http://host/wp-yajufurniture --title="yajufurniture" --admin_user=admin --allow-root
```

nginx 片段：

```nginx
location /yajufurniture/ {
    alias /var/www/sites/yajufurniture/;
    try_files $uri $uri/ /yajufurniture/404.html;
}
location /wp-yajufurniture/ {
    alias /var/www/wp-yajufurniture/;
    index index.php;
    location ~ \.php$ { include snippets/fastcgi-php.conf; fastcgi_pass unix:/run/php/php8.1-fpm.sock; }
}
```

## 六、本地校验

```bash
curl -s "http://<host>/wp-yajufurniture/wp-json/mirror/v1/products?per_page=5" | head
curl -sI "http://<host>/yajufurniture/product.html?slug=<slug>" | head -1
```

E2E 用例与缺陷清单见组织仓库 `docs/e2e-report-2026-12-03.html`。
