# 云资源申请管理系统

这是一个用于《云计算技术》期末实验的前后端分离 Web 应用。系统使用 Flask 提供后端 API，使用 openGauss/GaussDB 保存资源申请数据，前端由 Nginx 托管静态页面。

## 功能说明

- 提交云资源申请。
- 查询申请列表。
- 查看申请详情。
- 审批申请：待审批、已通过、已拒绝。
- 删除申请。
- 查看申请数量统计。

## 技术选型

- 后端：Python + Flask + psycopg2。
- 前端：HTML + CSS + JavaScript。
- 数据库：openGauss/GaussDB。
- 容器化：Docker + Docker Compose。
- 前端部署：Nginx。

## 项目结构

```text
cloud-resource-app/
  backend/
    app.py
    requirements.txt
    Dockerfile
  frontend/
    index.html
    app.js
    style.css
    nginx.conf
    Dockerfile
  database/
    init.sql
  docker-compose.yml
  README.md
  实验报告素材.md
```

## 启动步骤

进入项目目录：

```powershell
cd cloud-resource-app
```

构建并启动所有容器：

```powershell
docker compose up --build
```

访问前端页面：

```text
http://localhost:8080
```

后端健康检查接口：

```text
http://localhost:5000/api/health
```

停止服务：

```powershell
docker compose down
```

如果需要清空数据库数据，可以删除数据卷后重新启动：

```powershell
docker compose down -v
docker compose up --build
```

## API 接口

| 方法 | 路径 | 功能 |
| --- | --- | --- |
| GET | `/api/health` | 后端健康检查 |
| GET | `/api/stats` | 查询申请统计 |
| GET | `/api/requests` | 查询全部申请 |
| GET | `/api/requests?status=pending` | 按状态查询申请 |
| GET | `/api/requests/<id>` | 查询申请详情 |
| POST | `/api/requests` | 新增资源申请 |
| PUT | `/api/requests/<id>/status` | 修改申请状态 |
| DELETE | `/api/requests/<id>` | 删除申请 |

## 演示流程

1. 打开 `http://localhost:8080`。
2. 填写申请人、资源类型、资源规格、申请天数和申请用途。
3. 点击“提交申请”，观察列表和统计数据变化。
4. 点击“详情”，查看后端返回的单条申请数据。
5. 点击“通过”或“拒绝”，观察状态变化。
6. 使用状态筛选查看不同审批状态的申请。
7. 点击“删除”，演示数据库删除操作。

## 华为云开发者空间部署说明

1. 将 `cloud-resource-app` 上传到华为云开发者空间。
2. 确认环境中已安装 Docker 和 Docker Compose。
3. 在项目根目录执行 `docker compose up --build`。
4. 如果云环境需要开放端口，请开放前端端口 `8080`，后端端口 `5000` 可用于接口检查。
5. 访问开发者空间提供的 `8080` 端口地址，完成页面功能测试。

## 注意事项

- `docker-compose.yml` 中数据库默认密码是 `Gaussdb@123`，实验演示可以使用，正式环境应改为安全密码。
- 后端通过环境变量连接数据库，关键变量包括 `DB_HOST`、`DB_PORT`、`DB_NAME`、`DB_USER` 和 `DB_PASSWORD`。
- 数据库初始化脚本位于 `database/init.sql`，首次启动数据库容器时会自动创建表和示例数据。
