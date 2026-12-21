# Kubernetes（CKA）知识点清单（草稿）

> **阶段 6 通用性试生成产物**：仅推进到「新技能启动流程」第 3 步（生成标准清单草稿），**不开课、不建章节、不建路线图**。
> 领域配置：`vault/领域/kubernetes.yaml`（编号前缀 `K8S`）。
> 标准来源：CNCF 官方 CKA 课程大纲（https://github.com/cncf/curriculum ，读取日期：`2026-12-21`）+ Kubernetes 官方文档（https://kubernetes.io/docs/ ）。
> 讲解等级按任务书附录 B 判定（因尚未编写 K8s 项目任务书，高权重生产必考项暂标为 `详讲` 或 `讲清`，正式立项时由用户在审批点确认）。

| 编号 | 知识点 | 来源（原文位置） | 权重 | 讲解等级 | 判定依据 | 课程 | 环境/集群差异 | 状态 |
|---|---|---|---|---|---|---|---|---|
| K8S-ARCH-01 | RBAC 权限管理（Role / ClusterRole / RoleBinding / ServiceAccount） | CNCF CKA · Cluster Architecture (25%) | 5 | 详讲 | 高权重域核心考点 + 生产最小权限必需 | — | 无 | 未分配 |
| K8S-ARCH-02 | 基础设施准备与 `kubeadm` 搭建/升级集群及 etcd 备份恢复 | CNCF CKA · Cluster Architecture (25%) | 5 | 详讲 | 高权重域核心考点（含控制面 HA 与 etcd snapshot） | — | 单机实验可用 kind/k3s 理解概念，升级与 etcd 需 kubeadm 集群 | 未分配 |
| K8S-ARCH-03 | Helm 与 Kustomize 管理集群组件与应用发布 | CNCF CKA · Cluster Architecture (25%) | 4 | 详讲 | CKA 2025/2026 考纲重点 + 云原生运维高频 | — | 无 | 未分配 |
| K8S-ARCH-04 | 扩展接口（CRI / CNI / CSI）与 CRD / Operator 机制 | CNCF CKA · Cluster Architecture (25%) | 3 | 讲清 | 关键知识领域，理解插件体系与排障边界 | — | 容器运行时默认 containerd（不再用 dockershim） | 未分配 |
| K8S-WORK-01 | Deployment 滚动更新、回滚与 ReplicaSet 自愈机制 | CNCF CKA · Workloads & Scheduling (15%) | 5 | 详讲 | 生产发布与回滚核心技能 | — | 无 | 未分配 |
| K8S-WORK-02 | ConfigMap 与 Secret 配置注入（环境变量与卷挂载） | CNCF CKA · Workloads & Scheduling (15%) | 4 | 详讲 | 生产配置与密钥解耦必需 | — | 无 | 未分配 |
| K8S-WORK-03 | 探针（liveness / readiness / startupProbe）与资源 requests/limits | CNCF CKA · Workloads & Scheduling (15%) | 5 | 详讲 | 自愈、就绪切流与防 OOMKilled 核心 | — | 依赖底层 Linux cgroup v2（衔接 Linux 第 27 课） | 未分配 |
| K8S-WORK-04 | 调度控制（nodeSelector、Affinity、Taints/Tolerations）与 HPA 自动扩缩 | CNCF CKA · Workloads & Scheduling (15%) | 3 | 讲清 | 关键知识领域，生产弹性与节点隔离常用 | — | HPA 依赖 metrics-server 组件 | 未分配 |
| K8S-NET-01 | Pod 间网络连通模型与 CNI 插件基础 | CNCF CKA · Services & Networking (20%) | 4 | 讲清 | 高权重网络域基础模型 | — | Flannel / Calico / Cilium 实现差异 | 未分配 |
| K8S-NET-02 | Service 类型（ClusterIP / NodePort / LoadBalancer）与 Endpoints/EndpointSlice | CNCF CKA · Services & Networking (20%) | 5 | 详讲 | 高权重网络域核心，服务发现与流量转发基石 | — | 本地实验集群无云 LB，常用 NodePort 或 MetalLB | 未分配 |
| K8S-NET-03 | Ingress 控制器与新一代 Gateway API 入口流量路由 | CNCF CKA · Services & Networking (20%) | 4 | 详讲 | CKA 2025/2026 考纲新增 Gateway API 重点 | — | 衔接 Linux 第 20–23 课 Nginx 反代与 HTTPS TLS | 未分配 |
| K8S-NET-04 | NetworkPolicy 东西向网络隔离与 CoreDNS 解析排查 | CNCF CKA · Services & Networking (20%) | 4 | 详讲 | 高权重网络域 + 集群内 DNS 与隔离排障核心 | — | 需 CNI 支持 NetworkPolicy（如 Calico/Cilium，Flannel 默认不生效） | 未分配 |
| K8S-STOR-01 | PersistentVolume（PV）、PVC 与访问模式/回收策略 | CNCF CKA · Storage (10%) | 4 | 详讲 | 有状态应用持久化核心（衔接 Docker Volume） | — | 无 | 未分配 |
| K8S-STOR-02 | StorageClass 动态制备与卷挂载（volumeMounts） | CNCF CKA · Storage (10%) | 3 | 讲清 | 关键知识领域，云盘动态挂载标准方式 | — | 阿里云使用 CSI 插件对接云盘，本地实验用 local-path | 未分配 |
| K8S-TRBL-01 | 集群组件与节点故障排查（kube-apiserver / kubelet / NotReady） | CNCF CKA · Troubleshooting (30%) | 5 | 详讲 | CKA 最高权重域（30%）核心能力 | — | 强依赖 Linux systemd / journalctl / 证书排查能力 | 未分配 |
| K8S-TRBL-02 | 应用与容器故障排查（CrashLoopBackOff / ImagePullBackOff / OOMKilled / 日志） | CNCF CKA · Troubleshooting (30%) | 5 | 详讲 | CKA 最高权重域（30%）日常运维最高频 | — | 无 | 未分配 |
| K8S-TRBL-03 | 集群网络故障排查（Service 无 Endpoints / DNS 失败 / NetworkPolicy 拦截） | CNCF CKA · Troubleshooting (30%) | 5 | 详讲 | CKA 最高权重域（30%）+ 衔接五层排障方法 | — | 无 | 未分配 |
| K8S-TRBL-04 | 集群监控指标观察（`kubectl top` / metrics-server / Events） | CNCF CKA · Troubleshooting (30%) | 3 | 点到 | 辅助定位工具，配合排查流程掌握即可 | — | 需安装 metrics-server 才支持 `kubectl top` | 未分配 |

## 变更记录

| 日期 | 改动内容 | 原因 | 是否已由用户确认 |
|---|---|---|---|
| 2026-12-21 | 依据 CNCF CKA 官方考纲（5 大领域）生成 18 条草稿知识点 | 阶段 6 通用性验证（按审批点 1 Q4，仅生成清单草稿，不开课） | 待审批点 3 确认 |
