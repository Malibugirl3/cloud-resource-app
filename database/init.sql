-- =========================================================================
-- 1. 核心权限配置：创建允许远程连接的业务账号，绕过 openGauss 初始用户远程限制
-- =========================================================================
CREATE USER appuser WITH PASSWORD 'App_1234@ws' SYSADMIN;

-- =========================================================================
-- 2. 业务表结构初始化
-- =========================================================================
CREATE TABLE IF NOT EXISTS resource_requests (
    id SERIAL PRIMARY KEY,
    applicant VARCHAR(80) NOT NULL,
    resource_type VARCHAR(50) NOT NULL,
    specification VARCHAR(120) NOT NULL,
    purpose TEXT NOT NULL,
    duration_days INTEGER NOT NULL CHECK (duration_days > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================================
-- 3. 初始测试数据注入
-- =========================================================================
INSERT INTO resource_requests (
    applicant,
    resource_type,
    specification,
    purpose,
    duration_days,
    status
)
SELECT
    'Alice',
    'Cloud Server',
    '2 vCPU / 4 GB RAM / 40 GB disk',
    'Course experiment API deployment',
    7,
    'pending'
WHERE NOT EXISTS (
    SELECT 1 FROM resource_requests WHERE applicant = 'Alice' AND purpose = 'Course experiment API deployment'
);

INSERT INTO resource_requests (
    applicant,
    resource_type,
    specification,
    purpose,
    duration_days,
    status
)
SELECT
    'Bob',
    'GaussDB',
    'Basic test instance',
    'Database read and write testing',
    5,
    'approved'
WHERE NOT EXISTS (
    SELECT 1 FROM resource_requests WHERE applicant = 'Bob' AND purpose = 'Database read and write testing'
);