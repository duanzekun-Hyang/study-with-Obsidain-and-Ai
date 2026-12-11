---
type: 参考资料
ref_id: "m1-devsec-ssh-baseline"
track: 教学源
module: "模块一：登录与账号权限"
lessons: ["06"]
source_url: "https://github.com/dev-sec/ssh-baseline"
engine: "git-sparse"
source_tier: "🏛️ 一手 Git 源码/文档"
fetched: 2026-12-11
---
[[学习/linux运维/资料/参考/目录|← 返回参考资料目录]]

> [!info] 一手参考原文（轨 B · 教学与实践源（定直觉类比、因果与防坑））
> - **标题**：DevSec SSH Hardening Baseline（GitHub 官方仓库 README 与控制项）
> - **真实来源**：https://github.com/dev-sec/ssh-baseline
> - **信源评级**：🏛️ 一手 Git 源码/文档 · **提取引擎**：`git-sparse` · **抓取日期**：2026-12-11
> - **绑定课程**：06
> - **参考用途**：对照行业基线梳理 P01 基线加固清单的每一项风险说明与回滚验证思路
> - **裁决纪律**：若本文与本项目的 `准备.md` 环境实测或验收约束冲突，一律以环境实测与项目约束为准。

DevSec SSH Baseline
===================

This Compliance Profile ensures, that all hardening projects keep the same quality.

- https://github.com/dev-sec/puppet-ssh-hardening
- https://github.com/dev-sec/chef-ssh-hardening
- https://github.com/dev-sec/ansible-ssh-hardening

## Standalone Usage

This Compliance Profile requires [InSpec](https://github.com/chef/inspec) for execution:

```
$ git clone https://github.com/dev-sec/ssh-baseline
$ inspec exec ssh-baseline
```

You can also execute the profile directly from Github:

```
$ inspec exec https://github.com/dev-sec/ssh-baseline
```

## License and Author

* Author:: Patrick Muench <patrick.muench1111@googlemail.com>
* Author:: Dominik Richter <dominik.richter@googlemail.com>
* Author:: Christoph Hartmann <chris@lollyrock.com>
* Author:: Edmund Haselwanter <me@ehaselwanter.com>

* Copyright 2014-2017, The DevSec Hardening Framework Team

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
