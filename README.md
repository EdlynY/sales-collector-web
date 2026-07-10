# 销售数据收集 — 网页版

一个支持单机测试 + 多人共享的销售数据收集页面。

- **未配置后端时**：数据保存在浏览器 localStorage，仅供本机测试。
- **配置 Supabase 后**：数据存在云端，多人打开同一个链接即可共享数据。

## 数据字段

- **门店名称**（必填，文本输入）
- **各产品数量**（按 Group 填写数量）
- **Group 折扣**（每个 Group 的折扣均可手动输入）
- **私人订制**（Group 3 下可输入产品名称、价格、数量）
- **实际收款**（自动计算，也可手动修改）
- **销售日期**（必填，默认今天）
- **备注**（选填）

### 门店示例

门店名称改为文本输入，可直接填写，例如：

- 中心店
- 万盛店
- 光明店
- 红山店
- 环球店
- 上塘店
- 鹭湖店

### 产品分组与折扣

产品按三个 Group 分组录入，每个 Group 的折扣均可手动输入，实际收款计算公式：

```
实际收款 = Group1×折扣 + Group2×折扣 + (小周天 + 私人订制)×Group3折扣
```

#### Group 1

默认折扣 `0.28`，可手动修改。

| 产品名称 | 标价（元） | 产品名称 | 标价（元） |
| -------- | ---------- | -------- | ---------- |
| 舒乐     | 1780       | 青春Q    | 4800       |
| 净灵     | 3280       | 博恩     | 12800      |
| 普乐     | 3280       | 颅腔套   | 1680       |
| 肽v      | 3580       | 胸腔套   | 1680       |
| 乐维     | 3980       | 致敬20   | 980        |
| 金结霜   | 3980       | 小分子肽 | 1680       |
|          |            | 三参饮   | 2980       |

#### Group 2

默认折扣 `1`，可手动修改。

- 藏医药液：158 元

#### Group 3

默认折扣 `0.35`，可手动修改。

- **小周天**：39800 元，填写数量后按 `数量 × 39800 × Group3折扣` 计算
- **私人订制**：可输入产品名称、价格、数量，按 `价格 × 数量 × Group3折扣` 计算

小周天与私人订制可同时输入，各自计入实际收款。

> 后台数据表仍保留 `product`、`price`、`discount`、`quantity`、`receipt` 等字段；每条记录按所在 Group 写入对应折扣。

## 本地测试

直接用浏览器打开 `index.html` 即可使用。未配置 Supabase 时数据只存在当前浏览器。

## 多人共享：连接 Supabase 后端

### 1. 创建 Supabase 项目

1. 访问 [https://supabase.com](https://supabase.com) 并注册/登录。
2. 新建一个 Project，等待初始化完成。

### 2. 创建数据表

进入项目的 **Table Editor**，新建一张表 `sales`，字段如下：

| 字段名        | 类型         | 说明                              |
| ------------- | ------------ | --------------------------------- |
| `id`          | uuid         | 主键，Default: `gen_random_uuid()` |
| `store`       | text         | 门店名称                          |
| `product`     | text         | 产品名称                          |
| `price`       | numeric      | 产品标价                          |
| `discount`    | numeric      | 折扣，默认 1                      |
| `quantity`    | numeric      | 销售数量                          |
| `receipt`     | numeric      | 实际收款                          |
| `sale_date`   | date         | 销售日期                          |
| `notes`       | text         | 备注                              |
| `created_at`  | timestamptz  | Default: `now()`                  |

或者直接在 **SQL Editor** 里执行：

```sql
-- 启用 pgcrypto 扩展（如果还没启用）
create extension if not exists pgcrypto;

-- 创建数据表（如果已存在则跳过）
create table if not exists public.sales (
  id uuid default gen_random_uuid() primary key,
  store text not null,
  product text not null,
  price numeric not null,
  discount numeric default 1,
  quantity numeric not null,
  receipt numeric not null,
  sale_date date not null,
  notes text,
  created_at timestamptz default now()
);

-- 允许匿名用户进行所有操作（适合内部小团队使用）
alter table public.sales enable row level security;

drop policy if exists "Allow all" on public.sales;
create policy "Allow all"
  on public.sales
  for all
  to anon
  using (true)
  with check (true);
```

### 3. 获取 API 凭证

1. 进入 **Project Settings → API**。
2. 复制 **Project URL** 和 **anon public API key**。
3. 打开 `config.js`，把这两个值分别填入 `SUPABASE_URL` 和 `SUPABASE_ANON_KEY`。

```js
const SUPABASE_URL = 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';
```

### 4. 开启匿名登录

进入 **Authentication → Providers**，找到 **Anonymous**，打开开关。

### 5. 部署网页

把 `sales-collector-web` 整个文件夹部署到任意静态托管：

- **Netlify Drop**：打开 [https://app.netlify.com/drop](https://app.netlify.com/drop)，把文件夹拖上去即可。
- **GitHub Pages / Vercel / Cloudflare Pages**：导入该文件夹自动部署。

部署后，所有人访问同一个链接即可共享数据。

## 功能

- 录入、编辑、删除销售记录
- 自动计算实际收款
- 按门店或产品搜索
- 实时汇总：总实收、总销量、记录数
- 导出 CSV

## 安全提示

上面的配置把数据表设为匿名用户可读写，只要拿到网页链接和 anon key 的人都能访问。如果数据敏感，建议在 Supabase 里启用邮箱/微信等认证方式，并修改 RLS 策略，只允许登录用户访问。
