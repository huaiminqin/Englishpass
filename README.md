# 英语刷单词系统

一个功能完整的英语单词记忆系统，采用莫兰迪色系设计，支持用户注册登录、单词管理、刷题练习、错题本等功能。

## 功能特性

### 用户系统
- **注册/登录**：用户可注册新账号，所有新注册用户默认为普通用户
- **角色管理**：
  - 普通用户：基础单词学习功能
  - 管理员：可以管理其他用户、重置用户密码
  - 超级管理员：可以设置/取消其他用户的管理员权限
- **账号状态**：管理员可以禁用/启用普通用户账号
- **密码管理**：
  - 用户可以自行修改密码
  - 忘记密码可以一键通知管理员（由 `ADMIN_EMAIL` 配置）
  - 管理员重置密码后，密码变为"123456"

### 单词管理
- **手动添加**：单个单词录入（单词、词性、词义）
- **批量添加**：多行文本批量导入
- **Excel导入**：支持.xlsx/.xls文件导入，提供导入模板下载
- **自定义顺序**：支持按导入顺序或自定义顺序排列
- **搜索功能**：支持按单词或释义搜索
- **编辑删除**：支持对已添加单词的修改和删除

### 刷题系统
- **两种模式**：
  - 看英语选中文：显示英文单词，输入中文释义
  - 看中文选英文：显示中文释义，输入英文单词
- **出题顺序**：支持按导入顺序或随机顺序
- **Pass功能**：答对后可以标记为"熟知"，该单词不再出现在练习中
- **错题处理**：答错后询问是否加入错题本

### 错题本与已掌握
- **错题本**：集中管理答错的单词，显示答错次数
- **已掌握单词**：查看所有标记为熟知的单词
- **恢复功能**：可以将错题或已掌握单词恢复为学习状态

### 统计功能
- 总单词数统计
- 已掌握单词数
- 需复习单词数（错题本）
- 学习中单词数
- 掌握进度百分比

## 技术栈

- **后端**：Node.js + Express.js
- **数据库**：MySQL
- **前端**：原生 HTML5 + CSS3 + JavaScript（SPA单页应用）
- **安全**：JWT认证、bcrypt密码加密、Helmet安全头
- **文件处理**：Multer + xlsx

## 快速开始

### 1. 环境要求

- Node.js 14+
- MySQL 5.7+

### 2. 安装依赖

```bash
npm install
```

### 3. 配置环境变量

复制 `.env.example` 为 `.env`，并修改配置：

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=english_pass
JWT_SECRET=please_change_this_jwt_secret_in_production
PORT=3000
ADMIN_EMAIL=admin@example.com
SUPER_ADMIN_USERNAME=superadmin
SUPER_ADMIN_PASSWORD=ChangeMe123!
SUPER_ADMIN_EMAIL=superadmin@example.com
```

### 4. 初始化数据库

```bash
npm run init-db
```

或

```bash
node scripts/init-db.js
```

这将自动创建数据库表结构和超级管理员账号。

### 5. 启动服务器

```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

### 6. 访问系统

打开浏览器访问 `http://localhost:3000`

**默认超级管理员账号：**
- 用户名：`SUPER_ADMIN_USERNAME`（默认 `superadmin`）
- 密码：`SUPER_ADMIN_PASSWORD`（默认 `ChangeMe123!`）

## 数据库表结构

### users（用户表）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键，自增 |
| username | VARCHAR(50) | 用户名，唯一 |
| email | VARCHAR(100) | 邮箱 |
| password | VARCHAR(255) | 加密密码 |
| role | ENUM | 角色：user/admin/super_admin |
| status | ENUM | 状态：active/disabled |
| created_at | TIMESTAMP | 创建时间 |
| last_login | TIMESTAMP | 最后登录时间 |

### words（单词表）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键，自增 |
| user_id | INT | 所属用户ID（外键） |
| word | VARCHAR(100) | 英文单词 |
| meaning | TEXT | 中文释义 |
| part_of_speech | VARCHAR(50) | 词性 |
| order_num | INT | 排序号 |
| created_at | TIMESTAMP | 创建时间 |

### user_word_status（用户单词状态表）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键，自增 |
| user_id | INT | 用户ID（外键） |
| word_id | INT | 单词ID（外键） |
| status | ENUM | 状态：learning/passed/wrong |
| wrong_count | INT | 答错次数 |
| last_reviewed | TIMESTAMP | 最后复习时间 |

### password_reset_requests（密码重置请求表）
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键，自增 |
| user_id | INT | 请求用户ID |
| admin_id | INT | 处理管理员ID |
| status | ENUM | 状态：pending/completed |
| requested_at | TIMESTAMP | 请求时间 |
| completed_at | TIMESTAMP | 完成时间 |

## Excel导入模板格式

Excel文件需要包含以下列：

| 单词 | 词义 | 词性 |
|------|------|------|
| apple | 苹果 | n. |
| run | 跑 | v. |
| beautiful | 美丽的 | adj. |

**注意：** 系统也支持使用 word/meaning/part_of_speech 作为列名。

## 项目结构

```
englishpass/
├── package.json          # 项目依赖
├── server.js             # 服务器入口
├── db.js                 # 数据库连接
├── .env.example          # 环境变量示例
├── scripts/
│   └── init-db.js        # 数据库初始化脚本
├── routes/
│   ├── auth.js           # 认证路由
│   ├── users.js          # 用户管理路由
│   ├── words.js          # 单词管理路由
│   └── practice.js       # 练习路由
├── middleware/
│   └── auth.js           # JWT认证中间件
├── public/               # 前端静态文件
│   ├── index.html        # 主页面
│   ├── css/
│   │   └── style.css     # 样式文件
│   └── js/
│       ├── utils.js      # 工具函数
│       ├── auth.js       # 认证功能
│       ├── dashboard.js  # 仪表盘
│       ├── words.js      # 单词管理
│       ├── practice.js   # 练习功能
│       └── admin.js      # 管理员功能
└── uploads/              # 上传文件目录
```

## 截图展示

系统采用莫兰迪色系设计，界面简洁高级：

- 登录/注册页面：居中卡片式布局
- 仪表盘：统计数据卡片 + 进度条
- 单词管理：表格展示 + 快速添加
- 刷题界面：大字体单词卡片 + 答案输入
- 错题本/已掌握：列表式管理

## 安全说明

1. 所有密码使用 bcrypt 加密存储
2. JWT Token 24小时过期
3. 敏感操作需要管理员权限验证
4. 使用 Helmet 设置安全 HTTP 头
5. API 请求速率限制

## 开发计划

- [x] 用户注册登录系统
- [x] 角色权限管理
- [x] 单词 CRUD 操作
- [x] Excel 导入功能
- [x] 刷题系统（两种模式）
- [x] 错题本功能
- [x] Pass 标记功能
- [x] 密码重置流程
- [x] 学习统计
- [ ] 复习提醒功能
- [ ] 单词发音功能
- [ ] 例句管理

## 许可证

MIT License（见 `LICENSE`）


## 联系支持

- 作者：huaiminqin
- 联系方式：1773242617@qq.com
