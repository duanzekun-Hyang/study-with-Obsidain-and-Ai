---
type: 概念
generated_index: true
project: "linux运维"
unit: "21"
aliases:
  - "TLS"
  - "HTTPS"
  - "subjectAltName"
  - "SAN"
  - "openssl req"
  - "openssl x509"
  - "certbot"
definition: "非对称加密协商会话密钥后切对称加密传输；现代客户端强制校验 `subjectAltName` 扩展，私钥必 `chmod 600`。"
chapters:
  - "[[学习/linux运维/章节/21-HTTPS自签证书]]"
  - "[[学习/linux运维/章节/19-DNS与连通性排查]]"
  - "[[学习/linux运维/章节/23-综合实战P02Web站点HTTPS上线]]"
chapter_count: 3
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# TLS 混合加密与 IP SAN 自签证书

> [!abstract] 一句话定义
> 非对称加密协商会话密钥后切对称加密传输；现代客户端强制校验 `subjectAltName` 扩展，私钥必 `chmod 600`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（3）
- 🎯 **主讲**：[[学习/linux运维/章节/21-HTTPS自签证书#一、TLS 混合加密与必加 IP SAN 边界|21 · 一、TLS 混合加密与必加 IP SAN 边界]]（未学）（提到 29 次）
- 🔗 也涉及：[[学习/linux运维/章节/19-DNS与连通性排查#二、云网络两大经典排障错觉与 nc / curl -v / mtr|19 · 二、云网络两大经典排障错觉与 nc / curl -…]]（未学）（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/23-综合实战P02Web站点HTTPS上线#一、从 V2（HTTP 8081）演进到 V3（HTTPS 8443 + 301 重定向）的 3 个关键升级|23 · 一、从 V2（HTTP 8081）演进到 V3（HT…]]（未学）（提到 13 次）

## ❌ 错题与半对题（0）
- 暂无错题 🎉

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 0 / 共 0）
- 暂无

## 🃏 相关卡片（0）
- 暂无（可在章节里划线 →「🃏 提炼成卡片」）

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
