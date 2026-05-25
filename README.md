# SQL Visual Builder

纯前端 SQL 可视化构建器，零依赖，浏览器直接打开。

## 功能

- 画布拖拽建表，字段可视化编辑
- 字段圆点拖拽创建外键关系（1:1 / 1:N / N:M）
- 实时生成 SELECT/JOIN、CREATE TABLE 语句
- 支持 MySQL / PostgreSQL / SQLite 三种方言
- 导入 SQL 自动建表（解析 CREATE TABLE）
- 项目导出/导入 JSON
- 导出为 PNG 图片
- 日/夜主题切换
- 画布滚轮缩放、中键/空格+拖拽平移、小地图导航

## 字段属性

PK、NN (NOT NULL)、UQ (UNIQUE)、AI (AUTO_INCREMENT)、UN (UNSIGNED)、默认值、CHECK 约束、字段注释、长度/精度

## 表属性

表注释、存储引擎、字符集

## 关系属性

ON DELETE / ON UPDATE（CASCADE / SET NULL / RESTRICT / NO ACTION）

## 使用

直接浏览器打开 `index.html`，无需安装任何依赖。

## License

MIT
